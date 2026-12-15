import logger from '../utils/logger.js';

export function notFoundMiddleware(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
}

export function errorMiddleware(error, req, res, next) {
  if (res.headersSent) return next(error);
  logger.error(error);
  const status = error.status ?? (error.name === 'CastError' ? 400 : 500);
  let message = error.message;

  if (error.status === 401) {
    message = 'GitHub Token không hợp lệ hoặc đã hết hạn (401 Bad credentials). Vui lòng cập nhật GITHUB_TOKEN mới vào file .env.';
  } else if (!process.env.GITHUB_TOKEN && message?.includes('GITHUB_TOKEN')) {
    message = 'Chưa thiết lập biến GITHUB_TOKEN trong file .env.';
  }

  res.status(status).json({
    success: false,
    message: status === 500 && !message ? 'Internal server error' : message
  });
}
