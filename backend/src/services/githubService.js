import { getOctokit } from '../config/github.js';
import Repository from '../models/Repository.js';
import Workflow from '../models/Workflow.js';
import WorkflowRun from '../models/WorkflowRun.js';
import Job from '../models/Job.js';
import Step from '../models/Step.js';
import Commit from '../models/Commit.js';
import { evaluateAlertRules } from './adminService.js';
import logger from '../utils/logger.js';

const perPage = 100;

export async function syncRepositories() {
  const targetUser = process.env.GITHUB_USER || process.env.GITHUB_OAUTH_ALLOWED_USERS?.split(',')[0]?.trim() || 'HLNTrinh';
  let octokit = getOctokit();
  let data = [];
  let authenticatedListSucceeded = false;
  const hasToken = Boolean(process.env.GITHUB_TOKEN?.trim());

  if (hasToken) {
    try {
      data = await octokit.paginate(octokit.repos.listForAuthenticatedUser, {
        per_page: perPage,
        sort: 'updated'
      });
      authenticatedListSucceeded = true;
    } catch (error) {
      logger.warn(`listForAuthenticatedUser không thành công (${error.message}). Chuyển sang đồng bộ kho lưu trữ công khai của "${targetUser}" không dùng token...`);
      octokit = getOctokit(true);
      try {
        data = await octokit.paginate(octokit.repos.listForUser, {
          username: targetUser,
          per_page: perPage,
          sort: 'updated'
        });
      } catch (userErr) {
        logger.error(`Không thể lấy danh sách kho lưu trữ của ${targetUser}: ${userErr.message}`);
        throw userErr;
      }
    }
  } else {
    logger.info(`Chưa có GITHUB_TOKEN. Tự động đồng bộ các kho lưu trữ công khai của "${targetUser}"...`);
    octokit = getOctokit(true);
    try {
      data = await octokit.paginate(octokit.repos.listForUser, {
        username: targetUser,
        per_page: perPage,
        sort: 'updated'
      });
    } catch (userErr) {
      logger.error(`Không thể lấy danh sách kho lưu trữ của ${targetUser}: ${userErr.message}`);
      throw userErr;
    }
  }

  const repositories = [];
  if (authenticatedListSucceeded && data.length > 0) {
    await Repository.updateMany(
      { enabled: true, githubId: { $nin: data.map((repo) => repo.id) } },
      { $set: { enabled: false } }
    );
  }

  for (const repo of data) {
    let workflows = [];
    try {
      workflows = await octokit.paginate(octokit.actions.listRepoWorkflows, {
        owner: repo.owner.login,
        repo: repo.name,
        per_page: perPage
      });
    } catch (workflowErr) {
      if (workflowErr.status === 401) {
        octokit = getOctokit(true);
        try {
          workflows = await octokit.paginate(octokit.actions.listRepoWorkflows, {
            owner: repo.owner.login,
            repo: repo.name,
            per_page: perPage
          });
        } catch {
          workflows = [];
        }
      }
    }

    if (!workflows || workflows.length === 0) {
      await Repository.updateOne({ githubId: repo.id }, { $set: { enabled: false } });
      continue;
    }

    const repository = await saveRepository(repo);
    await saveWorkflows(workflows, repository);
    if (repository.monitoringEnabled !== false) repositories.push(repository);
  }
  return repositories;
}

function saveRepository(repo) {
  return Repository.findOneAndUpdate(
    { githubId: repo.id },
    {
      owner: repo.owner.login,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description ?? '',
      htmlUrl: repo.html_url,
      defaultBranch: repo.default_branch,
      isPrivate: repo.private,
      enabled: true
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

function saveWorkflows(workflows, repository) {
  return Promise.all(workflows.map((workflow) => Workflow.findOneAndUpdate(
    { githubId: workflow.id },
    {
      repository: repository._id,
      name: workflow.name,
      path: workflow.path,
      state: workflow.state,
      htmlUrl: workflow.html_url,
      badgeUrl: workflow.badge_url
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  )));
}

function mapRun(run, repository, workflow) {
  return {
    githubId: run.id,
    repository: repository._id,
    workflow: workflow?._id,
    name: run.name ?? '',
    event: run.event,
    status: run.status,
    conclusion: run.conclusion,
    branch: run.head_branch ?? '',
    commitSha: run.head_sha,
    actor: run.actor?.login ?? '',
    htmlUrl: run.html_url,
    runNumber: run.run_number,
    runAttempt: run.run_attempt,
    createdAt: run.created_at,
    startedAt: run.run_started_at,
    updatedAtGitHub: run.updated_at,
    completedAt: run.updated_at && run.status === 'completed' ? run.updated_at : undefined
  };
}

async function syncRunJobs(octokit, repository, savedRun, githubRunId) {
  let data;
  try {
    const res = await octokit.actions.listJobsForWorkflowRun({
      owner: repository.owner,
      repo: repository.name,
      run_id: githubRunId,
      per_page: perPage
    });
    data = res.data;
  } catch (err) {
    if (err.status === 401) {
      const fallbackOctokit = getOctokit(true);
      const res = await fallbackOctokit.actions.listJobsForWorkflowRun({
        owner: repository.owner,
        repo: repository.name,
        run_id: githubRunId,
        per_page: perPage
      });
      data = res.data;
    } else {
      logger.warn(`Không thể lấy jobs cho run ${githubRunId}: ${err.message}`);
      return;
    }
  }

  for (const job of data.jobs) {
    const savedJob = await Job.findOneAndUpdate(
      { githubId: job.id },
      {
        run: savedRun._id,
        name: job.name,
        status: job.status,
        conclusion: job.conclusion,
        htmlUrl: job.html_url,
        startedAt: job.started_at,
        completedAt: job.completed_at,
        runnerName: job.runner_name,
        runnerGroupName: job.runner_group_name
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await Promise.all(job.steps.map((step) => Step.findOneAndUpdate(
      { job: savedJob._id, number: step.number },
      {
        name: step.name,
        status: step.status,
        conclusion: step.conclusion,
        startedAt: step.started_at,
        completedAt: step.completed_at
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )));
  }
}

export async function syncRepository(fullName) {
  const [owner, name] = fullName.split('/');
  let repository = await Repository.findOne({
    fullName,
    enabled: true,
    $or: [{ monitoringEnabled: true }, { monitoringEnabled: { $exists: false } }]
  });

  let octokit = getOctokit();

  if (!repository) {
    try {
      const { data } = await octokit.repos.get({ owner, repo: name });
      repository = await saveRepository(data);
    } catch (err) {
      if (err.status === 401) {
        octokit = getOctokit(true);
        const { data } = await octokit.repos.get({ owner, repo: name });
        repository = await saveRepository(data);
      } else {
        const error = new Error(`Repository not found or disabled: ${fullName}`);
        error.status = 404;
        throw error;
      }
    }
  }

  let workflowData;
  try {
    workflowData = await octokit.paginate(octokit.actions.listRepoWorkflows, {
      owner: repository.owner,
      repo: repository.name,
      per_page: perPage
    });
  } catch (err) {
    if (err.status === 401) {
      octokit = getOctokit(true);
      workflowData = await octokit.paginate(octokit.actions.listRepoWorkflows, {
        owner: repository.owner,
        repo: repository.name,
        per_page: perPage
      });
    } else {
      throw err;
    }
  }

  if (workflowData.length === 0) {
    repository.enabled = false;
    await repository.save();
    const error = new Error(`Repository does not contain any GitHub Actions workflows: ${fullName}`);
    error.status = 404;
    throw error;
  }

  let runData;
  try {
    const res = await octokit.actions.listWorkflowRunsForRepo({
      owner: repository.owner,
      repo: repository.name,
      per_page: perPage
    });
    runData = res.data;
  } catch (err) {
    if (err.status === 401) {
      octokit = getOctokit(true);
      const res = await octokit.actions.listWorkflowRunsForRepo({
        owner: repository.owner,
        repo: repository.name,
        per_page: perPage
      });
      runData = res.data;
    } else {
      throw err;
    }
  }

  const workflows = await saveWorkflows(workflowData, repository);
  const workflowsById = new Map(workflows.map((workflow) => [workflow.githubId, workflow]));

  for (const run of runData.workflow_runs) {
    const savedRun = await WorkflowRun.findOneAndUpdate(
      { githubId: run.id },
      mapRun(run, repository, workflowsById.get(run.workflow_id)),
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
        timestamps: false,
        overwriteImmutable: true
      }
    );
    await syncRunJobs(octokit, repository, savedRun, run.id);
  }

  const commitCount = await syncCommitHistoryForRepository(octokit, repository);

  repository.lastSyncedAt = new Date();
  await repository.save();
  return {
    repository,
    workflowCount: workflows.length,
    runCount: runData.workflow_runs.length,
    commitCount
  };
}

async function syncCommitHistoryForRepository(octokit, repository) {
  let commits = [];
  try {
    commits = await octokit.paginate(octokit.repos.listCommits, {
      owner: repository.owner,
      repo: repository.name,
      sha: repository.defaultBranch,
      per_page: perPage
    });
  } catch (error) {
    if (error.status === 409) return 0;
    if (error.status === 401) {
      const fallbackOctokit = getOctokit(true);
      try {
        commits = await fallbackOctokit.paginate(fallbackOctokit.repos.listCommits, {
          owner: repository.owner,
          repo: repository.name,
          sha: repository.defaultBranch,
          per_page: perPage
        });
      } catch (fallbackError) {
        logger.warn(`Không thể lấy commit cho ${repository.fullName}: ${fallbackError.message}`);
      }
    } else {
      logger.warn(`Không thể lấy commit cho ${repository.fullName}: ${error.message}`);
    }
  }
  const latestRuns = await WorkflowRun.find({ repository: repository._id })
    .sort({ updatedAtGitHub: -1, createdAt: -1 })
    .select('githubId commitSha')
    .lean();
  const latestRunBySha = new Map();
  for (const run of latestRuns) {
    if (!latestRunBySha.has(run.commitSha)) latestRunBySha.set(run.commitSha, run);
  }

  for (let offset = 0; offset < commits.length; offset += 500) {
    const batch = commits.slice(offset, offset + 500);
    await Commit.bulkWrite(batch.map((commit) => ({
      updateOne: {
        filter: { repository: repository._id, sha: commit.sha },
        update: {
          $set: {
            branch: repository.defaultBranch,
            message: commit.commit.message,
            author: commit.author?.login ?? commit.commit.author?.name ?? '',
            committedAt: commit.commit.author?.date,
            htmlUrl: commit.html_url,
            workflowRun: latestRunBySha.get(commit.sha)?._id ?? null
          }
        },
        upsert: true
      }
    })));
  }
  return commits.length;
}

export async function syncCommitHistory(fullName) {
  const [owner, name, ...extra] = fullName.split('/');
  if (!owner || !name || extra.length) {
    const error = new Error('Repository must use the owner/name format');
    error.status = 400;
    throw error;
  }
  const octokit = getOctokit();
  let data;
  try {
    ({ data } = await octokit.repos.get({ owner, repo: name }));
  } catch (error) {
    if (error.status === 404) {
      await Repository.updateOne(
        { fullName, enabled: true },
        { $set: { enabled: false } }
      );
      logger.warn(`Đã tắt repository không còn truy cập được trên GitHub: ${fullName}`);
    }
    throw error;
  }
  const repository = await saveRepository(data);
  const commitCount = await syncCommitHistoryForRepository(octokit, repository);
  repository.lastSyncedAt = new Date();
  await repository.save();
  return { repository: repository.fullName, commitCount };
}

export async function syncAll() {
  const repositories = await syncRepositories();
  const results = [];
  for (const repository of repositories) {
    results.push(await syncRepository(repository.fullName));
  }
  return results;
}

export async function upsertWebhookCommits(payload) {
  const repoData = payload.repository;
  const branchPrefix = 'refs/heads/';
  if (!repoData || payload.deleted || !payload.ref?.startsWith(branchPrefix)) return null;

  const branch = payload.ref.slice(branchPrefix.length);
  if (!branch) return null;

  const repository = await saveRepository(repoData);
  if (repository.monitoringEnabled === false) return null;

  const commits = [...(Array.isArray(payload.commits) ? payload.commits : [])];
  if (payload.head_commit?.id && !commits.some((commit) => commit.id === payload.head_commit.id)) {
    commits.push(payload.head_commit);
  }
  const validCommits = commits.filter((commit) => typeof commit.id === 'string' && commit.id);
  if (!validCommits.length) return null;

  const commitShas = validCommits.map((commit) => commit.id);
  const latestRuns = await WorkflowRun.find({
    repository: repository._id,
    commitSha: { $in: commitShas }
  })
    .sort({ updatedAtGitHub: -1, createdAt: -1 })
    .select('githubId commitSha')
    .lean();
  const latestRunBySha = new Map();
  for (const run of latestRuns) {
    if (!latestRunBySha.has(run.commitSha)) latestRunBySha.set(run.commitSha, run);
  }

  await Commit.bulkWrite(validCommits.map((commit) => ({
    updateOne: {
      filter: { repository: repository._id, sha: commit.id },
      update: {
        $set: {
          branch,
          message: commit.message ?? '',
          author: commit.author?.username ?? commit.author?.name ?? '',
          committedAt: commit.timestamp,
          htmlUrl: `https://github.com/${repoData.full_name}/commit/${commit.id}`,
          workflowRun: latestRunBySha.get(commit.id)?._id ?? null
        }
      },
      upsert: true
    }
  })), { ordered: false });

  repository.lastSyncedAt = new Date();
  await repository.save();
  return { repository: repository.fullName, commitCount: validCommits.length };
}

export async function upsertWebhookRun(payload) {
  const repoData = payload.repository;
  if (!repoData) return null;
  const repository = await Repository.findOneAndUpdate(
    { githubId: repoData.id },
    {
      owner: repoData.owner.login,
      name: repoData.name,
      fullName: repoData.full_name,
      description: repoData.description ?? '',
      htmlUrl: repoData.html_url,
      defaultBranch: repoData.default_branch,
      isPrivate: repoData.private,
      enabled: true
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const sourceRun = payload.workflow_run;
  if (sourceRun) {
    const workflow = sourceRun.workflow_id
      ? await Workflow.findOne({ githubId: sourceRun.workflow_id })
      : null;
    const run = await WorkflowRun.findOneAndUpdate(
      { githubId: sourceRun.id },
      mapRun(sourceRun, repository, workflow),
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
        timestamps: false,
        overwriteImmutable: true
      }
    );
    if (payload.action === 'completed' || payload.action === 'in_progress') {
      await syncRunJobs(getOctokit(), repository, run, sourceRun.id);
    }
    if (payload.action === 'completed') await evaluateAlertRules(run);
    return run;
  }
  const sourceJob = payload.workflow_job;
  if (sourceJob) {
    const run = await WorkflowRun.findOne({ githubId: sourceJob.run_id });
    if (!run) return null;
    const job = await Job.findOneAndUpdate(
      { githubId: sourceJob.id },
      {
        run: run._id,
        name: sourceJob.name,
        status: sourceJob.status,
        conclusion: sourceJob.conclusion,
        htmlUrl: sourceJob.html_url,
        startedAt: sourceJob.started_at,
        completedAt: sourceJob.completed_at,
        runnerName: sourceJob.runner_name,
        runnerGroupName: sourceJob.runner_group_name
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await Promise.all((sourceJob.steps ?? []).map((step) => Step.findOneAndUpdate(
      { job: job._id, number: step.number },
      { name: step.name, status: step.status, conclusion: step.conclusion, startedAt: step.started_at, completedAt: step.completed_at },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )));
    return job;
  }
  return null;
}
