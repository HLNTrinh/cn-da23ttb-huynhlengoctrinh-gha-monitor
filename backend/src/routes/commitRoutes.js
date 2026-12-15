import { Router } from 'express';
import {
  exportCommits,
  getCiLatency,
  getCommitBranches,
  getCiResultByDay,
  getCommitHeatmap,
  getCommitsByAuthor,
  getCommitsByDay,
  getCommitsByRepository,
  getCommitRadar,
  getCommitSummary,
  listCommits,
  refreshCommitHistory
} from '../controllers/commitController.js';

const router = Router();
router.post('/sync', refreshCommitHistory);
router.get('/summary', getCommitSummary);
router.get('/by-day', getCommitsByDay);
router.get('/heatmap', getCommitHeatmap);
router.get('/by-author', getCommitsByAuthor);
router.get('/branches', getCommitBranches);
router.get('/by-repo', getCommitsByRepository);
router.get('/ci-result-by-day', getCiResultByDay);
router.get('/ci-latency', getCiLatency);
router.get('/radar', getCommitRadar);
router.get('/export', exportCommits);
router.get('/', listCommits);
export default router;
