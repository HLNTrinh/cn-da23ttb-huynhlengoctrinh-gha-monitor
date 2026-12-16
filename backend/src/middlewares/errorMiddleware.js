import logger from '../utils/logger.js';

export function notFoundMiddleware(req, res) {
  res.status(404).json({
    success: false,
    code: 'ROUTE_NOT_FOUND',
    message: 'Không tìm thấy chức năng được yêu cầu.'
  });
}

export function errorMiddleware(error, req, res, next) {
  if (res.headersSent) return next(error);
  logger.error(error);
  const status = error.status ?? (error.name === 'CastError' ? 400 : 500);
  const isSystemStatusRequest = req.method === 'GET' && req.path === '/api/admin/system/status';
  const isPasswordChangeRequest = req.method === 'POST' && req.path === '/api/admin/account/change-password';
  let message = error.message;

  if (isSystemStatusRequest && status >= 500) {
    message = 'Không thể tải trạng thái hệ thống. Vui lòng kiểm tra kết nối hoặc thử lại.';
  } else if (isPasswordChangeRequest && status >= 500) {
    message = 'Không thể đổi mật khẩu lúc này. Vui lòng thử lại.';
  } else if (error.status === 401) {
    message = 'GitHub Token không hợp lệ hoặc đã hết hạn (401 Bad credentials). Vui lòng cập nhật GITHUB_TOKEN mới vào file .env.';
  } else if (!process.env.GITHUB_TOKEN && message?.includes('GITHUB_TOKEN')) {
    message = 'Chưa thiết lập biến GITHUB_TOKEN trong file .env.';
  }

  const code = isSystemStatusRequest
    ? 'SYSTEM_STATUS_FAILED'
    : isPasswordChangeRequest
      ? 'PASSWORD_CHANGE_FAILED'
      : status === 401
        ? 'UNAUTHORIZED'
        : status === 400
          ? 'INVALID_REQUEST'
          : status === 404
            ? 'NOT_FOUND'
            : 'INTERNAL_SERVER_ERROR';

  res.status(status).json({
    success: false,
    code,
    message: status === 500 && !message ? 'Đã xảy ra lỗi máy chủ. Vui lòng thử lại.' : message
  });
}
