import { Octokit } from '@octokit/rest';

export function getOctokit(forceUnauthenticated = false) {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token && !forceUnauthenticated) {
    return new Octokit({ auth: token });
  }
  return new Octokit();
}
