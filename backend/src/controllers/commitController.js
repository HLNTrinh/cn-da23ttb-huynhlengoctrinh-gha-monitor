import Commit from '../models/Commit.js';
import Repository from '../models/Repository.js';
import WorkflowRun from '../models/WorkflowRun.js';
import Workflow from '../models/Workflow.js';
import { syncCommitHistory } from '../services/githubService.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';

function parseDate(value, fallback) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

async function buildCommitMatch(query) {
  const match = {};
  if (query.repository) {
    const repository = await Repository.findOne({ fullName: query.repository }).select('_id').lean();
    if (!repository) return null;
    match.repository = repository._id;
  }
  const since = parseDate(query.since, null);
  const until = parseDate(query.until, null);
  if (since || until) {
    match.committedAt = {};
    if (since) match.committedAt.$gte = since;
    if (until) match.committedAt.$lte = until;
  }
  if (query.author) match.author = query.author;
  if (query.branch) match.branch = query.branch;
  if (query.search) {
    const search = escapeRegex(String(query.search).slice(0, 100));
    const expression = { $regex: search, $options: 'i' };
    const repositories = await Repository.find({ fullName: expression }).select('_id').lean();
    match.$or = [
      { message: expression },
      { author: expression },
      { sha: expression },
      { repository: { $in: repositories.map((repository) => repository._id) } }
    ];
  }
  return match;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function runLookup() {
  return {
    $lookup: {
      from: WorkflowRun.collection.name,
      let: { repositoryId: '$repository', commitSha: '$sha' },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ['$repository', '$$repositoryId'] },
                { $eq: ['$commitSha', '$$commitSha'] }
              ]
            }
          }
        },
        { $sort: { updatedAtGitHub: -1, createdAt: -1 } },
        { $limit: 1 },
        { $project: { status: 1, conclusion: 1, startedAt: 1, completedAt: 1, createdAt: 1, htmlUrl: 1, runNumber: 1, workflow: 1 } }
      ],
      as: 'linkedRun'
    }
  };
}

function runCondition(query) {
  if (query.unlinked === 'true' || query.ciResult === 'unlinked') {
    return { $expr: { $eq: [{ $size: '$linkedRun' }, 0] } };
  }
  if (query.ciResult === 'success') return { 'linkedRun.conclusion': 'success' };
  if (query.ciResult === 'failure') return { 'linkedRun.conclusion': 'failure' };
  if (query.ciResult === 'in_progress') {
    return {
      'linkedRun.status': { $ne: 'completed' },
      $expr: { $gt: [{ $size: '$linkedRun' }, 0] }
    };
  }
  return null;
}

async function filteredPipeline(query, includeRun = false) {
  const match = await buildCommitMatch(query);
  if (!match) return null;
  const pipeline = [{ $match: match }];
  if (includeRun || query.ciResult || query.unlinked === 'true') {
    pipeline.push(runLookup());
    const condition = runCondition(query);
    if (condition) pipeline.push({ $match: condition });
  }
  return pipeline;
}

function dayKey(date) {
  return date.toISOString().slice(0, 10);
}

function completeDays(items, from, to, key) {
  const byDay = new Map(items.map((item) => [item._id, item]));
  const result = [];
  const cursor = new Date(from);
  cursor.setUTCHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setUTCHours(0, 0, 0, 0);
  while (cursor <= end) {
    const date = dayKey(cursor);
    result.push(byDay.get(date) || { _id: date, [key]: 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return result;
}

function dateRange(query, defaultDays = 30) {
  const until = parseDate(query.until, new Date());
  const since = parseDate(query.since, new Date(until.getTime() - defaultDays * 86400000));
  return { since, until };
}

export const listCommits = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page ?? '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit ?? '25', 10) || 25));
  const baseMatch = await buildCommitMatch(req.query);
  if (!baseMatch) return sendSuccess(res, { items: [], page, limit, total: 0, pages: 0 });
  const pipeline = [{ $match: baseMatch }, runLookup()];
  const condition = runCondition(req.query);
  if (condition) pipeline.push({ $match: condition });

  const total = await Commit.aggregate([...pipeline, { $count: 'total' }]);
  const sortField = req.query.sortBy === 'author' ? 'author'
    : req.query.sortBy === 'repository' ? 'repo.fullName'
      : 'committedAt';
  const sortOrder = req.query.sort === 'asc' ? 1 : -1;
  const commits = await Commit.aggregate([
    ...pipeline,
    { $lookup: { from: Repository.collection.name, localField: 'repository', foreignField: '_id', as: 'repo' } },
    { $sort: { [sortField]: sortOrder, _id: 1 } },
    { $skip: (page - 1) * limit },
    { $limit: limit },
    {
      $lookup: {
        from: Workflow.collection.name,
        localField: 'linkedRun.workflow',
        foreignField: '_id',
        as: 'workflow'
      }
    },
    {
      $project: {
        _id: 1, sha: 1, message: 1, branch: 1, author: 1, committedAt: 1, htmlUrl: 1,
        repository: { $arrayElemAt: ['$repo', 0] },
        workflowRun: { $arrayElemAt: ['$linkedRun', 0] },
        workflow: { $arrayElemAt: ['$workflow', 0] }
      }
    }
  ]);
  const items = commits.map((commit) => ({
    _id: commit._id,
    sha: commit.sha,
    message: commit.message,
    repository: commit.repository ? { _id: commit.repository._id, fullName: commit.repository.fullName } : null,
    branch: commit.branch,
    actor: commit.author,
    createdAt: commit.committedAt,
    runCreatedAt: commit.workflowRun?.createdAt,
    htmlUrl: commit.htmlUrl,
    workflow: commit.workflow,
    runNumber: commit.workflowRun?.runNumber,
    runHtmlUrl: commit.workflowRun?.htmlUrl,
    status: commit.workflowRun?.status,
    conclusion: commit.workflowRun?.conclusion
  }));
  const count = total[0]?.total ?? 0;
  sendSuccess(res, { items, page, limit, total: count, pages: Math.ceil(count / limit) });
});

export const getCommitSummary = asyncHandler(async (req, res) => {
  const pipeline = await filteredPipeline(req.query, true);
  if (!pipeline) return sendSuccess(res, { total: 0, authors: 0, linkedSuccessRate: 0, averageLatencySeconds: 0 });
  const result = await Commit.aggregate([
    ...pipeline,
    {
      $addFields: {
        latencySeconds: {
          $cond: [
            { $and: [{ $ne: [{ $arrayElemAt: ['$linkedRun.completedAt', 0] }, null] }, { $ne: ['$committedAt', null] }] },
            { $divide: [{ $subtract: [{ $arrayElemAt: ['$linkedRun.completedAt', 0] }, '$committedAt'] }, 1000] },
            null
          ]
        }
      }
    },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        authors: { $addToSet: '$author' },
        linked: { $sum: { $cond: [{ $gt: [{ $size: '$linkedRun' }, 0] }, 1, 0] } },
        successful: { $sum: { $cond: [{ $eq: [{ $arrayElemAt: ['$linkedRun.conclusion', 0] }, 'success'] }, 1, 0] } },
        averageLatencySeconds: { $avg: '$latencySeconds' }
      }
    },
    {
      $project: {
        _id: 0, total: 1, authors: { $size: '$authors' }, linked: 1, successful: 1,
        linkedSuccessRate: { $cond: [{ $gt: ['$total', 0] }, { $multiply: [{ $divide: ['$successful', '$total'] }, 100] }, 0] },
        averageLatencySeconds: { $ifNull: ['$averageLatencySeconds', 0] }
      }
    }
  ]);
  sendSuccess(res, result[0] || { total: 0, authors: 0, linkedSuccessRate: 0, averageLatencySeconds: 0 });
});

export const getCommitsByDay = asyncHandler(async (req, res) => {
  const { since, until } = dateRange(req.query);
  const pipeline = await filteredPipeline({ ...req.query, since, until });
  if (!pipeline) return sendSuccess(res, []);
  const items = await Commit.aggregate([
    ...pipeline,
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$committedAt' } }, commits: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);
  sendSuccess(res, completeDays(items, since, until, 'commits'));
});

export const getCommitHeatmap = asyncHandler(async (req, res) => {
  const { since, until } = dateRange(req.query, 84);
  const from = new Date(until.getTime() - 83 * 86400000);
  const pipeline = await filteredPipeline({ ...req.query, since: from, until });
  if (!pipeline) return sendSuccess(res, []);
  const items = await Commit.aggregate([
    ...pipeline,
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$committedAt' } }, commits: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);
  sendSuccess(res, completeDays(items, from, until, 'commits'));
});

export const getCommitsByAuthor = asyncHandler(async (req, res) => {
  const pipeline = await filteredPipeline(req.query);
  if (!pipeline) return sendSuccess(res, []);
  const items = await Commit.aggregate([
    ...pipeline,
    { $group: { _id: '$author', commits: { $sum: 1 } } },
    { $sort: { commits: -1 } },
    { $limit: 20 }
  ]);
  const bot = items.find((item) => item._id === 'github-actions[bot]');
  const humans = items.filter((item) => item._id !== 'github-actions[bot]');
  const top = humans.slice(0, 5);
  const otherCount = humans.slice(5).reduce((sum, item) => sum + item.commits, 0);
  const result = [...top.map((item) => ({ name: item._id || 'Không rõ', commits: item.commits }))];
  if (bot) result.push({ name: 'github-actions[bot]', commits: bot.commits });
  if (otherCount) result.push({ name: 'Khác', commits: otherCount });
  sendSuccess(res, result);
});

export const getCommitBranches = asyncHandler(async (req, res) => {
  const match = await buildCommitMatch(req.query);
  if (!match) return sendSuccess(res, []);
  const branches = await Commit.distinct('branch', match);
  sendSuccess(res, branches.filter(Boolean).sort());
});

export const getCommitsByRepository = asyncHandler(async (req, res) => {
  const pipeline = await filteredPipeline(req.query);
  if (!pipeline) return sendSuccess(res, []);
  const items = await Commit.aggregate([
    ...pipeline,
    { $group: { _id: '$repository', commits: { $sum: 1 } } },
    { $lookup: { from: Repository.collection.name, localField: '_id', foreignField: '_id', as: 'repository' } },
    { $project: { name: { $arrayElemAt: ['$repository.fullName', 0] }, commits: 1 } },
    { $sort: { commits: -1 } },
    { $limit: 20 }
  ]);
  sendSuccess(res, items);
});

export const getCiResultByDay = asyncHandler(async (req, res) => {
  const { since, until } = dateRange(req.query);
  const pipeline = await filteredPipeline({ ...req.query, since, until }, true);
  if (!pipeline) return sendSuccess(res, []);
  const items = await Commit.aggregate([
    ...pipeline,
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$committedAt' } },
        success: { $sum: { $cond: [{ $eq: [{ $arrayElemAt: ['$linkedRun.conclusion', 0] }, 'success'] }, 1, 0] } },
        failure: { $sum: { $cond: [{ $eq: [{ $arrayElemAt: ['$linkedRun.conclusion', 0] }, 'failure'] }, 1, 0] } },
        running: { $sum: { $cond: [{ $and: [{ $gt: [{ $size: '$linkedRun' }, 0] }, { $ne: [{ $arrayElemAt: ['$linkedRun.status', 0] }, 'completed'] }] }, 1, 0] } },
        unlinked: { $sum: { $cond: [{ $eq: [{ $size: '$linkedRun' }, 0] }, 1, 0] } }
      }
    },
    { $sort: { _id: 1 } }
  ]);
  sendSuccess(res, completeDays(items, since, until, 'success').map((day) => ({
    _id: day._id, success: day.success || 0, failure: day.failure || 0,
    running: day.running || 0, unlinked: day.unlinked || 0
  })));
});

export const getCiLatency = asyncHandler(async (req, res) => {
  const { since, until } = dateRange(req.query);
  const pipeline = await filteredPipeline({ ...req.query, since, until }, true);
  if (!pipeline) return sendSuccess(res, []);
  const items = await Commit.aggregate([
    ...pipeline,
    {
      $match: {
        'linkedRun.completedAt': { $ne: null }
      }
    },
    {
      $addFields: {
        latencySeconds: {
          $divide: [
            { $subtract: [{ $arrayElemAt: ['$linkedRun.completedAt', 0] }, '$committedAt'] },
            1000
          ]
        }
      }
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$committedAt' } },
        averageSeconds: { $avg: '$latencySeconds' },
        sortedLatencies: { $push: '$latencySeconds' }
      }
    },
    { $sort: { _id: 1 } }
  ]);
  sendSuccess(res, items.map((item) => {
    const sorted = item.sortedLatencies.sort((a, b) => a - b);
    return {
      _id: item._id,
      averageSeconds: Math.round(item.averageSeconds),
      p95Seconds: Math.round(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] || 0)
    };
  }));
});

export const getCommitRadar = asyncHandler(async (req, res) => {
  const selected = typeof req.query.repositories === 'string'
    ? req.query.repositories.split(',').filter(Boolean).slice(0, 3)
    : [];
  const { since, until } = dateRange(req.query, 30);
  const previousSince = new Date(since.getTime() - (until.getTime() - since.getTime()));
  const ids = await Repository.find({
    enabled: true,
    ...(selected.length ? { fullName: { $in: selected } } : {})
  }).select('_id fullName').sort({ fullName: 1 }).limit(3).lean();
  const rawSeries = await Promise.all(ids.map(async (repo) => {
    async function metrics(from, to) {
      const query = { ...req.query, repository: repo.fullName, since: from.toISOString(), until: to.toISOString() };
      const match = await buildCommitMatch(query);
      if (!match) {
        return { total: 0, linked: 0, successful: 0, averageLatencySeconds: 0, activeDays: 0, days: 1 };
      }
      const filtered = [{ $match: match }, runLookup()];
      const condition = runCondition(query);
      if (condition) filtered.push({ $match: condition });
      const [summary, activeDays] = await Promise.all([
        Commit.aggregate([
          ...filtered,
          {
            $addFields: {
              latencySeconds: {
                $cond: [
                  { $and: [
                    { $gt: [{ $size: '$linkedRun' }, 0] },
                    { $ne: [{ $arrayElemAt: ['$linkedRun.completedAt', 0] }, null] }
                  ] },
                  { $divide: [{ $subtract: [{ $arrayElemAt: ['$linkedRun.completedAt', 0] }, '$committedAt'] }, 1000] },
                  null
                ]
              }
            }
          },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              linked: { $sum: { $cond: [{ $gt: [{ $size: '$linkedRun' }, 0] }, 1, 0] } },
              successful: { $sum: { $cond: [{ $eq: [{ $arrayElemAt: ['$linkedRun.conclusion', 0] }, 'success'] }, 1, 0] } },
              averageLatency: { $avg: '$latencySeconds' }
            }
          }
        ]),
        Commit.aggregate([
          ...filtered.slice(0, 1),
          { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$committedAt' } } } },
          { $count: 'days' }
        ])
      ]);
      const value = summary[0] || {};
      return {
        total: value.total || 0,
        linked: value.linked || 0,
        successful: value.successful || 0,
        averageLatencySeconds: value.averageLatency || 0,
        activeDays: activeDays[0]?.days || 0,
        days: Math.max(1, Math.ceil((to - from) / 86400000))
      };
    }
    return {
      repository: repo.fullName,
      current: await metrics(since, until),
      previous: await metrics(previousSince, since)
    };
  }));
  const maxFrequency = Math.max(1, ...rawSeries.map((item) => item.current.total / item.current.days));
  const maxLatency = Math.max(1, ...rawSeries.map((item) => item.current.averageLatencySeconds));
  const normalize = (raw) => {
    const score = {
      frequency: Math.min(100, (raw.total / raw.days / maxFrequency) * 100),
      regularity: Math.min(100, (raw.activeDays / raw.days) * 100),
      ciCoverage: raw.total ? (raw.linked / raw.total) * 100 : 0,
      buildSuccess: raw.linked ? (raw.successful / raw.linked) * 100 : 0,
      ciSpeed: raw.averageLatencySeconds
        ? Math.max(0, 100 - (raw.averageLatencySeconds / maxLatency) * 100)
        : 100
    };
    return {
      ...raw,
      score: Object.fromEntries(Object.entries(score).map(([key, value]) => [key, Math.round(value * 10) / 10])),
      total: Math.round(Object.values(score).reduce((sum, value) => sum + value, 0) / 5)
    };
  };
  const series = rawSeries.map((item) => ({
    repository: item.repository,
    current: normalize(item.current),
    previous: normalize(item.previous)
  }));
  sendSuccess(res, {
    axes: [
      { key: 'frequency', label: 'Tần suất commit', formula: 'Commit mỗi ngày × 20, tối đa 100' },
      { key: 'regularity', label: 'Đều đặn', formula: 'Số ngày có commit / số ngày trong kỳ × 100' },
      { key: 'ciCoverage', label: 'Độ phủ CI', formula: 'Commit có workflow / tổng commit × 100' },
      { key: 'buildSuccess', label: 'Build thành công', formula: 'CI thành công / commit có CI × 100' },
      { key: 'ciSpeed', label: 'Tốc độ phản hồi CI', formula: '100 − thời lượng trung bình / thời lượng trung bình lớn nhất × 100' }
    ],
    series
  });
});

export const exportCommits = asyncHandler(async (req, res) => {
  const baseMatch = await buildCommitMatch(req.query);
  if (!baseMatch) return res.status(404).send('Không tìm thấy kho lưu trữ.');
  const pipeline = [{ $match: baseMatch }, runLookup()];
  const condition = runCondition(req.query);
  if (condition) pipeline.push({ $match: condition });
  const rows = await Commit.aggregate([
    ...pipeline,
    { $lookup: { from: Repository.collection.name, localField: 'repository', foreignField: '_id', as: 'repo' } },
    { $sort: { committedAt: -1 } },
    { $project: { sha: 1, message: 1, author: 1, branch: 1, committedAt: 1, repo: { $arrayElemAt: ['$repo.fullName', 0] }, conclusion: { $arrayElemAt: ['$linkedRun.conclusion', 0] } } }
  ]);
  const quote = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csv = ['SHA,Nội dung commit,Tác giả,Kho lưu trữ,Nhánh,Kết quả CI,Thời gian',
    ...rows.map((row) => [row.sha, row.message, row.author, row.repo, row.branch, row.conclusion || 'Chưa có lượt chạy', row.committedAt?.toISOString()].map(quote).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="lich-su-commit-${Date.now()}.csv"`);
  res.send(`\uFEFF${csv}`);
});

export const refreshCommitHistory = asyncHandler(async (req, res) => {
  const { repository } = req.body;
  if (typeof repository !== 'string' || !repository.trim()) {
    return res.status(400).json({ success: false, message: 'Repository is required' });
  }
  sendSuccess(res, await syncCommitHistory(repository.trim()));
});
