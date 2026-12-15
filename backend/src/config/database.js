import mongoose from 'mongoose';
import logger from '../utils/logger.js';

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gha-monitor';
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    logger.info(`Connected to MongoDB (${uri})`);
  } catch (error) {
    logger.error(`Không thể kết nối đến MongoDB tại "${uri}". Lỗi: ${error.message}`);
    logger.error('Vui lòng kiểm tra:');
    logger.error('1. Dịch vụ MongoDB đã được bật chưa? Chạy lệnh: net start MongoDB (hoặc Start-Service MongoDB trong PowerShell Administrator).');
    logger.error('2. Địa chỉ MONGODB_URI trong file .env đã chính xác chưa.');
    throw error;
  }
}
