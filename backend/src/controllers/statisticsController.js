import Repository from '../models/Repository.js';
import mongoose from 'mongoose';
import { getRadarStatistics, getStatistics } from '../services/statisticsService.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';

function toCsvValue(value) {
  if (value === null || value === undefined) return '';
  const stringValue = String(value);
  return /[",\n]/.test(stringValue) ? `"${stringValue.replace(/"/g, '""')}"` : stringValue;
}

function buildCsvReport(stats, repositoryName) {
  const rows = [
    ['BÁO CÁO THỐNG KÊ QUY TRÌNH GITHUB ACTIONS'],
    ['Kho lưu trữ', repositoryName || 'Tất cả kho lưu trữ'],
    ['Thời gian xuất', new Date().toLocaleString('vi-VN')],
    ['Phạm vi thống kê', '90 ngày gần nhất'],
    [],
    ['Chỉ số thống kê', 'Giá trị'],
    ['Tổng số lượt chạy quy trình', stats.total ?? 0],
    ['Số lượt chạy thành công', stats.successful ?? 0],
    ['Số lượt chạy thất bại', stats.failed ?? 0],
    ['Số lượt đang thực thi', stats.inProgress ?? 0],
    ['Thời lượng trung bình (phút)', stats.averageDurationMs ? Math.round(stats.averageDurationMs / 60000) : 0],
    ['Tỷ lệ thành công (%)', `${stats.successRate ?? 0}%`],
    [],
    ['Thống kê chi tiết theo ngày', 'Số lượt chạy']
  ];

  for (const day of stats.daily ?? []) {
    rows.push([day._id ?? '', day.total ?? 0]);
  }

  // Prepend UTF-8 BOM \uFEFF for Excel to display Vietnamese without mojibake
  return `\uFEFF${rows.map((row) => row.map(toCsvValue).join(',')).join('\n')}\n`;
}

function escapePdfText(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildPdfReport(stats, repositoryName) {
  const avgMinutes = stats.averageDurationMs ? Math.round(stats.averageDurationMs / 60000) : 0;
  const lines = [
    'BAO CAO THONG KE QUY TRINH CI/CD (GITHUB ACTIONS)',
    '=============================================================',
    `Kho luu tru: ${repositoryName || 'Tat ca kho luu tru'}`,
    `Thoi gian xuat: ${new Date().toLocaleString('vi-VN')}`,
    'Pham vi: 90 ngay gan nhat',
    '=============================================================',
    'TONG QUAN CHI SO:',
    `  * Tong so luot chay quy trinh: ${stats.total ?? 0} luot`,
    `  * Luot chay thanh cong: ${stats.successful ?? 0} luot`,
    `  * Luot chay that bai (loi): ${stats.failed ?? 0} luot`,
    `  * Luot dang thuc thi: ${stats.inProgress ?? 0} luot`,
    `  * Thoi luong trung binh: ${avgMinutes} phut`,
    `  * Ty le thanh cong: ${stats.successRate ?? 0}%`,
    '=============================================================',
    'CHI TIET LUOT CHAY THEO NGAY:'
  ];

  for (const day of stats.daily ?? []) {
    lines.push(`  - Ngay ${day._id ?? 'Chua ro'}: ${day.total ?? 0} luot chay`);
  }

  lines.push('=============================================================');
  lines.push('Bao cao duoc xuat tu dong tu He thong Giam sat GitHub Actions.');

  const stream = lines.map((line, index) => {
    const y = 760 - index * 18;
    return `BT /F1 11 Tf 50 ${y} Td (${escapePdfText(line)}) Tj ET`;
  }).join('\n');

  const contentStream = `<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    contentStream,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((objectContent, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${objectContent}\nendobj\n`;
  });

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return Buffer.from(pdf, 'binary');
}

export const getOverview = asyncHandler(async (req, res) => {
  let repositoryId;
  let repositoryName = 'Tất cả kho lưu trữ';

  if (req.query.repository) {
    const repository = await Repository.findOne({
      fullName: req.query.repository,
      enabled: true
    }).select('_id fullName').lean();
    if (!repository) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy kho lưu trữ' });
    }
    repositoryId = repository._id;
    repositoryName = repository.fullName;
  }

  sendSuccess(res, await getStatistics(repositoryId));
});

export const getRadar = asyncHandler(async (req, res) => {
  let repositoryId;
  if (req.query.repoId) {
    if (mongoose.isValidObjectId(req.query.repoId)) {
      repositoryId = new mongoose.Types.ObjectId(req.query.repoId);
    } else {
      const repository = await Repository.findOne({ fullName: req.query.repoId }).select('_id').lean();
      repositoryId = repository?._id;
    }
  }

  const now = new Date();
  const requestedFrom = req.query.from ? new Date(req.query.from) : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const requestedTo = req.query.to ? new Date(req.query.to) : now;
  const from = Number.isNaN(requestedFrom.getTime()) ? new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) : requestedFrom;
  const to = Number.isNaN(requestedTo.getTime()) ? now : requestedTo;

  sendSuccess(res, await getRadarStatistics({
    repositoryId,
    workflowIds: req.query.workflowIds,
    branch: req.query.branch?.trim() || '',
    from,
    to
  }));
});

export const exportOverview = asyncHandler(async (req, res) => {
  let repositoryId;
  let repositoryName = 'Tất cả kho lưu trữ';
  const format = String(req.query.format || 'csv').toLowerCase();

  if (req.query.repository) {
    const repository = await Repository.findOne({
      fullName: req.query.repository,
      enabled: true
    }).select('_id fullName').lean();
    if (!repository) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy kho lưu trữ' });
    }
    repositoryId = repository._id;
    repositoryName = repository.fullName;
  }

  const stats = await getStatistics(repositoryId);

  if (format === 'pdf') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="bao-cao-thong-ke-${Date.now()}.pdf"`);
    return res.send(buildPdfReport(stats, repositoryName));
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="bao-cao-thong-ke-${Date.now()}.csv"`);
  return res.send(buildCsvReport(stats, repositoryName));
});
