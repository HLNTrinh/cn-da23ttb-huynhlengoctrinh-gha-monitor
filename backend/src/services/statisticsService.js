
import WorkflowRun from '../models/WorkflowRun.js';
import Workflow from '../models/Workflow.js';
import Repository from '../models/Repository.js';
import mongoose from 'mongoose';

function normalizeRange(value, minimum, maximum) {
  if (!Number.isFinite(value) || maximum <= minimum) return 100;
  return Math.max(0, Math.min(100, ((value - minimum) / (maximum - minimum)) * 100));
}

export async function getRadarStatistics({ repositoryId, workflowIds, branch, from, to }) {
  const workflowIdList = (workflowIds || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  const match = {
    createdAt: { $gte: from, $lte: to },
    ...(repositoryId ? { repository: repositoryId } : {}),
    ...(branch ? { branch } : {}),
    ...(workflowIdList.length
      ? { workflow: { $in: workflowIdList
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
          .map((id) => new mongoose.Types.ObjectId(id)) } }
      : {})
  };

  const grouped = await WorkflowRun.aggregate([
    { $match: match },
    {
      $addFields: {
        durationSeconds: {
          $cond: [
            { $and: [{ $ne: ['$startedAt', null] }, { $ne: ['$completedAt', null] }] },
            { $divide: [{ $subtract: ['$completedAt', '$startedAt'] }, 1000] },
            0
          ]
        }
      }
    },
    {
      $group: {
        _id: '$workflow',
        name: { $first: '$name' },
        runs: { $sum: 1 },
        successes: { $sum: { $cond: [{ $eq: ['$conclusion', 'success'] }, 1, 0] } },
        failures: { $sum: { $cond: [{ $eq: ['$conclusion', 'failure'] }, 1, 0] } },
        retries: { $sum: { $cond: [{ $gt: ['$runAttempt', 1] }, 1, 0] } },
        mainRuns: { $sum: { $cond: [{ $eq: ['$branch', 'main'] }, 1, 0] } },
        mainFailures: { $sum: { $cond: [{ $and: [{ $eq: ['$branch', 'main'] }, { $eq: ['$conclusion', 'failure'] }] }, 1, 0] } },
        averageDurationSeconds: { $avg: '$durationSeconds' },
        durationDeviationSeconds: { $stdDevSamp: '$durationSeconds' }
      }
    },
    { $sort: { runs: -1 } }
  ]);

  if (!grouped.length) {
    return {
      axes: [
        { key: 'success', label: 'Tỷ lệ thành công', unit: 'percent' },
        { key: 'speed', label: 'Tốc độ', unit: 'percent' },
        { key: 'stability', label: 'Ổn định', unit: 'percent' },
        { key: 'frequency', label: 'Tần suất chạy', unit: 'percent' },
        { key: 'recovery', label: 'Khả năng phục hồi', unit: 'percent' },
        { key: 'mainBranch', label: 'Ít thất bại nhánh main', unit: 'percent' }
      ],
      series: []
    };
  }

  const workflowLookup = await Workflow.aggregate([
    { $match: { _id: { $in: grouped.map((item) => item._id).filter(Boolean) } } },
    { $project: { _id: 1, name: 1 } }
  ]);
  const workflowNames = new Map(workflowLookup.map((item) => [item._id.toString(), item.name]));

  const maxRuns = Math.max(1, ...grouped.map((item) => item.runs));
  const maxAverageDuration = Math.max(1, ...grouped.map((item) => item.averageDurationSeconds || 0));

  const series = grouped.map((item) => {
    const runs = item.runs || 0;
    const success = runs ? (item.successes / runs) * 100 : 0;
    const speed = 100 - normalizeRange(item.averageDurationSeconds || 0, 0, maxAverageDuration);
    const deviation = item.durationDeviationSeconds || 0;
    const stability = Math.max(0, 100 - normalizeRange(deviation, 0, item.averageDurationSeconds || 1));
    const frequency = (runs / maxRuns) * 100;
    const retryScore = runs ? 100 - ((item.retries / runs) * 100) : 100;
    const recovery = Math.round((stability + retryScore) / 2);
    const mainFailureRate = item.mainRuns ? (item.mainFailures / item.mainRuns) * 100 : 0;
    const mainBranch = 100 - mainFailureRate;

    const score = {
      success: Math.round(success * 10) / 10,
      speed: Math.round(speed * 10) / 10,
      stability: Math.round(stability * 10) / 10,
      frequency: Math.round(frequency * 10) / 10,
      recovery: Math.round(recovery * 10) / 10,
      mainBranch: Math.round(mainBranch * 10) / 10
    };
    const total = Math.round(Object.values(score).reduce((sum, value) => sum + value, 0) / 6 * 10) / 10;

    return {
      workflowId: item._id ? item._id.toString() : 'unknown',
      name: item._id ? (workflowNames.get(item._id.toString()) || item.name || 'Workflow') : (item.name || 'Workflow'),
      raw: {
        success,
        averageDurationSeconds: item.averageDurationSeconds || 0,
        stabilityDeviationSeconds: deviation,
        runs,
        recoverySeconds: 0,
        mainFailureRate
      },
      score,
      total,
      enoughData: runs >= 5
    };
  });

  return {
    axes: [
      { key: 'success', label: 'Tỷ lệ thành công', unit: 'percent' },
      { key: 'speed', label: 'Tốc độ', unit: 'percent' },
      { key: 'stability', label: 'Ổn định', unit: 'percent' },
      { key: 'frequency', label: 'Tần suất chạy', unit: 'percent' },
      { key: 'recovery', label: 'Khả năng phục hồi', unit: 'percent' },
      { key: 'mainBranch', label: 'Ít thất bại nhánh main', unit: 'percent' }
    ],
    series
  };
}

function statisticsMatch(since, until, repositoryId) {
  return {
    createdAt: {
      $gte: since,
      $lte: until
    },
    ...(repositoryId ? { repository: repositoryId } : {})
  };
}

// Thống kê tất cả repository và chi tiết từng repository
async function getRepositoryStatistics(repositoryId, since, until) {
  const repositoryFilter = repositoryId
    ? { _id: repositoryId }
    : {};

  const details = await Repository.aggregate([
    {
      $match: repositoryFilter
    },
    {
      $lookup: {
        from: Workflow.collection.name,
        let: { repoId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ['$repository', '$$repoId'] }
            }
          },
          {
            $count: 'total'
          }
        ],
        as: 'workflowStats'
      }
    },
    {
      $lookup: {
        from: WorkflowRun.collection.name,
        let: { repoId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$repository', '$$repoId'] },
                  { $gte: ['$createdAt', since] },
                  { $lte: ['$createdAt', until] }
                ]
              }
            }
          },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              successful: {
                $sum: {
                  $cond: [
                    { $eq: ['$conclusion', 'success'] },
                    1,
                    0
                  ]
                }
              },
              failed: {
                $sum: {
                  $cond: [
                    { $eq: ['$conclusion', 'failure'] },
                    1,
                    0
                  ]
                }
              },
              inProgress: {
                $sum: {
                  $cond: [
                    { $ne: ['$status', 'completed'] },
                    1,
                    0
                  ]
                }
              }
            }
          }
        ],
        as: 'runStats'
      }
    },
    {
      $project: {
        _id: 1,
        owner: 1,
        name: 1,
        fullName: 1,
        htmlUrl: 1,
        isPrivate: 1,
        enabled: 1,
        monitoringEnabled: 1,
        lastSyncedAt: 1,

        workflowCount: {
          $ifNull: [
            { $arrayElemAt: ['$workflowStats.total', 0] },
            0
          ]
        },

        total: {
          $ifNull: [
            { $arrayElemAt: ['$runStats.total', 0] },
            0
          ]
        },

        successful: {
          $ifNull: [
            { $arrayElemAt: ['$runStats.successful', 0] },
            0
          ]
        },

        failed: {
          $ifNull: [
            { $arrayElemAt: ['$runStats.failed', 0] },
            0
          ]
        },

        inProgress: {
          $ifNull: [
            { $arrayElemAt: ['$runStats.inProgress', 0] },
            0
          ]
        }
      }
    },
    {
      $sort: { fullName: 1 }
    }
  ]);

  const total = details.length;
  const enabled = details.filter(repo => repo.enabled).length;
  const synced = details.filter(repo => repo.lastSyncedAt).length;
  const withWorkflows = details.filter(repo => repo.workflowCount > 0).length;
  const withRuns = details.filter(repo => repo.total > 0).length;

  const repositoryDetails = details.map(repo => ({
    ...repo,
    successRate: repo.total
      ? Math.round((repo.successful / repo.total) * 1000) / 10
      : 0
  }));

  return {
    summary: {
      total,
      enabled,
      disabled: total - enabled,
      synced,
      notSynced: total - synced,
      withWorkflows,
      withoutWorkflows: total - withWorkflows,
      withRuns,
      withoutRuns: total - withRuns
    },
    details: repositoryDetails
  };
}

export async function getStatistics(repositoryId) {
  const until = new Date();

  const since = new Date(
    until.getTime() - 90 * 24 * 60 * 60 * 1000
  );

  const match = statisticsMatch(since, until, repositoryId);

  const [totals, daily, repositoryData] = await Promise.all([
    WorkflowRun.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },

          successful: {
            $sum: {
              $cond: [
                { $eq: ['$conclusion', 'success'] },
                1,
                0
              ]
            }
          },

          failed: {
            $sum: {
              $cond: [
                { $eq: ['$conclusion', 'failure'] },
                1,
                0
              ]
            }
          },

          inProgress: {
            $sum: {
              $cond: [
                { $ne: ['$status', 'completed'] },
                1,
                0
              ]
            }
          },

          averageDurationMs: {
            $avg: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$startedAt', null] },
                    { $ne: ['$completedAt', null] }
                  ]
                },
                { $subtract: ['$completedAt', '$startedAt'] },
                null
              ]
            }
          }
        }
      }
    ]),

    WorkflowRun.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt'
            }
          },
          total: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]),

    getRepositoryStatistics(repositoryId, since, until)
  ]);

  const summary = totals[0] ?? {
    total: 0,
    successful: 0,
    failed: 0,
    inProgress: 0,
    averageDurationMs: null
  };

  return {
    ...summary,

    successRate: summary.total
      ? Math.round((summary.successful / summary.total) * 1000) / 10
      : 0,

    repositories: repositoryData.summary,
    repositoryDetails: repositoryData.details,
    daily
  };
}
