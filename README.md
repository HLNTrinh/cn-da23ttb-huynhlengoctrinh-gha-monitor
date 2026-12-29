# Đề tài: XÂY DỰNG HỆ THỐNG GIÁM SÁT VÀ THỐNG KÊ QUY TRÌNH GITHUB ACTIONS

## 👤 Thông tin sinh viên

- **Họ tên:** Huỳnh Lê Ngọc Trinh
- **Mã lớp:** DA23TTB
- **Mssv:** 110123058
- **Email:** sun478617@gmail.com
- **SĐT:** 0347293114

## 🧾 Thông tin đồ án

- **Tên đề tài:** XÂY DỰNG HỆ THỐNG GIÁM SÁT VÀ THỐNG KÊ QUY TRÌNH GITHUB ACTIONS
- **Giảng viên hướng dẫn:** Phạm Minh Đương
- **Email của giảng viên:** duongminh@tvu.edu.vn
- **Công nghệ sử dụng:** HTML, CSS, JavaScript, ReactJS
- **Thời gian thực hiện:** Từ 19/10/2026 đến ngày 31/12/2026
- 
Dashboard theo dõi repository, workflow, workflow run, job và step của GitHub Actions. Backend Express lưu dữ liệu trong MongoDB; frontend React hiển thị thống kê và trạng thái CI/CD.

## Tính năng

- Đăng nhập GitHub OAuth và giới hạn người dùng được phép truy cập.
- Chỉ lấy và đồng bộ repository có ít nhất một GitHub Actions workflow.
- Đồng bộ workflow, workflow run, job và step.
- Đồng bộ lịch sử commit trên nhánh mặc định của các repository đã kết nối, kể cả commit chưa chạy workflow.
- Lọc thống kê workflow theo repository.
- Theo dõi thống kê và lịch sử chạy workflow trên dashboard.
- Nhận sự kiện GitHub webhook cho `push`, `workflow_run` và `workflow_job`.
- Trang quản trị tổng hợp, phân quyền Admin/Viewer, quản lý repository được giám sát, quy tắc/lịch sử cảnh báo trong ứng dụng và nhật ký hoạt động.
- Dashboard và danh sách workflow run tự làm mới mỗi 15 giây; trạng thái mới được cập nhật từ GitHub webhook.

## Chạy nhanh bằng Docker Compose

Yêu cầu: Docker Desktop, GitHub token có quyền đọc metadata, nội dung repository và Actions, cùng một GitHub OAuth App.

1. Tạo file cấu hình từ mẫu:

   ```powershell
   Copy-Item .env.example .env
   Copy-Item backend\.env.example backend\.env
   ```

2. Tạo GitHub OAuth App trong **Settings → Developer settings → OAuth Apps**:
   - Homepage URL: `http://localhost:5173`
   - Authorization callback URL: `http://localhost:5173/api/auth/github/callback`
   - Trên Codespaces, thay `localhost:5173` bằng URL cổng 5173 trong tab **Ports**.

3. Cấu hình `.env` ở thư mục gốc:
   - `GITHUB_TOKEN`: token đọc các repository cần theo dõi.
   - `GITHUB_OAUTH_ALLOWED_USERS`: username GitHub được phép đăng nhập.
   - `GITHUB_OAUTH_REDIRECT_URI`: callback URL chính xác đã đăng ký trong OAuth App.
   - `CLIENT_URL`: origin của frontend (trên Codespaces là URL cổng 5173).
   - `SESSION_SECRET`: chuỗi ngẫu nhiên tối thiểu 32 ký tự.
   - `ADMIN_EMAIL` và `ADMIN_PASSWORD`: tài khoản email/mật khẩu riêng cho trang Admin (mật khẩu tối thiểu 14 ký tự).

4. Cấu hình `GITHUB_OAUTH_CLIENT_ID` và `GITHUB_OAUTH_CLIENT_SECRET` trong `backend\.env`. Khi chạy cục bộ không dùng Docker, các biến còn lại cũng cần được cấu hình trong `backend\.env`. Hãy dùng mật khẩu ngẫu nhiên và không commit file `.env`.

5. Tải image từ Docker Hub và khởi động ứng dụng:

   ```powershell
   docker compose pull
   docker compose up -d
   ```

6. Mở URL frontend (trên Codespaces, dùng URL cổng 5173 trong tab **Ports**) và đăng nhập bằng GitHub. Backend tự đồng bộ kho lưu trữ, quy trình, lượt chạy và commit khi khởi động; webhook tiếp tục cập nhật trạng thái mới.

Frontend: <http://localhost:5173> · Backend health check: <http://localhost:4000/api/health>

Đăng nhập trang người dùng tại <http://localhost:5173/login> bằng GitHub OAuth. Cổng quản trị tách riêng tại <http://localhost:5173/admin> bằng `ADMIN_EMAIL`/`ADMIN_PASSWORD`; tài khoản đầu tiên được khởi tạo khi backend kết nối MongoDB lần đầu. Mật khẩu được lưu dưới dạng hash scrypt. Sau khi đăng nhập, có thể đổi mật khẩu hoặc tạo thêm tài khoản Admin trong cổng quản trị. Việc đổi biến môi trường sau lần khởi tạo không tự thay mật khẩu đã lưu.

Có thể tạo `SESSION_SECRET` bằng PowerShell:

```powershell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

## Chạy cục bộ

Yêu cầu: Node.js 20+, MongoDB 7+ đang chạy, và GitHub OAuth App.

1. Sao chép cấu hình:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   Copy-Item frontend\.env.example frontend\.env
   ```

2. Trong `backend\.env`, cấu hình `MONGODB_URI`, `GITHUB_TOKEN`, `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `GITHUB_OAUTH_ALLOWED_USERS` và `SESSION_SECRET`. Đặt callback URL của GitHub OAuth App và `GITHUB_OAUTH_REDIRECT_URI` thành `http://localhost:5173/api/auth/github/callback`.

3. Mở hai cửa sổ PowerShell riêng và chạy backend, frontend:

   ```powershell
   Set-Location backend
   npm install
   npm run dev
   ```

   ```powershell
   Set-Location frontend
   npm install
   npm run dev
   ```

## Cấu hình

| Biến | Mô tả |
|---|---|
| `MONGODB_URI` | MongoDB connection string. |
| `GITHUB_TOKEN` | Token backend dùng để đọc repository, workflow, run và job. |
| `AUTH_MODE` | `github` để yêu cầu đăng nhập OAuth (mặc định); `none` để tắt OAuth. |
| `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET` | Thông tin GitHub OAuth App; chỉ cấu hình ở backend. |
| `GITHUB_OAUTH_ALLOWED_USERS` | Username GitHub được phép đăng nhập, phân cách bằng dấu phẩy. |
| `GITHUB_OAUTH_REDIRECT_URI` | OAuth callback URL; mặc định `http://localhost:5173/api/auth/github/callback`. Phải khớp với callback URL trong GitHub OAuth App. |
| `SESSION_SECRET` | Khóa ký session cookie; dùng chuỗi ngẫu nhiên tối thiểu 32 ký tự. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Email và mật khẩu (14–256 ký tự) khởi tạo tài khoản Admin đầu tiên; chỉ dùng lúc MongoDB chưa có tài khoản Admin. |
| `CLIENT_URL` | Origin frontend được backend cho phép gọi API. |
| `API_KEY` | Khóa API tùy chọn khi chạy `AUTH_MODE=none`. |
| `GITHUB_WEBHOOK_SECRET` | Secret xác thực chữ ký webhook. |
| `SYNC_ON_START` | Đồng bộ khi backend khởi động (mặc định `true`); đặt `false` để tắt. Docker Compose đọc biến này từ `.env` gốc. |
| `SYNC_INTERVAL_MINUTES` | Khoảng thời gian tự đồng bộ dữ liệu GitHub định kỳ theo phút (mặc định `0.1666667`, tương đương khoảng 10 giây); đặt giá trị không hợp lệ hoặc `0` để không chạy chu kỳ. |
| `PORT` | Cổng backend; mặc định `4000`. |

Không commit `.env`, GitHub token, OAuth client secret hoặc API key. Không dùng biến `VITE_*` làm bí mật: giá trị frontend được nhúng vào bundle và có thể xem từ trình duyệt.

## API

Các endpoint tiêu biểu:

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/health` | Health check. |
| `GET` | `/api/auth/me` | Thông tin phiên đăng nhập hiện tại. |
| `GET` | `/api/auth/github` | Bắt đầu đăng nhập GitHub OAuth. |
| `POST` | `/api/auth/logout` | Đăng xuất. |
| `GET` | `/api/repositories` | Danh sách repository. |
| `POST` | `/api/repositories/sync` | Tải repository từ GitHub. |
| `POST` | `/api/repositories/sync-all` | Đồng bộ tất cả repository. |
| `GET` | `/api/repositories/:owner/:name` | Chi tiết repository. |
| `POST` | `/api/repositories/:owner/:name/sync` | Đồng bộ một repository. |
| `GET` | `/api/workflows` | Danh sách workflow. |
| `GET` | `/api/workflows/:id` | Chi tiết workflow. |
| `GET` | `/api/runs?page=1&limit=25` | Danh sách workflow run có phân trang. |
| `GET` | `/api/runs/:id` | Chi tiết run, kèm jobs và steps. |
| `GET` | `/api/commits?page=1&limit=25&repository=owner/name` | Danh sách commit từ lịch sử repository, có thể lọc theo repository. |
| `POST` | `/api/commits/sync` | Đồng bộ lịch sử commit nhánh mặc định từ repository GitHub; JSON body: `{"repository":"owner/name"}`. |
| `GET` | `/api/jobs/run/:runId` | Jobs của một run. |
| `GET` | `/api/jobs/:id` | Chi tiết job và steps. |
| `GET` | `/api/statistics` | Thống kê workflow. |
| `GET` | `/api/statistics?repository=owner/name` | Thống kê workflow theo repository trong 90 ngày gần nhất. |
| `POST` | `/api/webhooks/github` | Nhận webhook `push`, `workflow_run` và `workflow_job`. |
| `GET` | `/api/admin-auth/me` | Trạng thái đăng nhập cổng Admin riêng. |
| `POST` | `/api/admin-auth/login` | Đăng nhập cổng Admin bằng email/mật khẩu. |
| `POST` | `/api/admin-auth/logout` | Đăng xuất khỏi cổng Admin. |
| `GET` | `/api/admin/overview` | Thống kê nhanh dành cho quản trị viên. |
| `GET`, `POST` | `/api/admin/users` | Liệt kê/thêm người dùng GitHub và vai trò `admin`/`viewer`. |
| `GET`, `POST` | `/api/admin/alerts/rules` | Liệt kê/tạo quy tắc cảnh báo. |
| `GET` | `/api/admin/alerts/history` | Lịch sử cảnh báo trong ứng dụng. |
| `GET` | `/api/admin/activity` | Nhật ký hoạt động hệ thống. |

Tài liệu chi tiết về endpoint, webhook và cài đặt nằm trong thư mục [`docs`](./docs/).

Quản trị hệ thống dùng tài khoản email/mật khẩu riêng, độc lập với GitHub OAuth. Tài khoản Admin đầu tiên lấy từ `ADMIN_EMAIL`/`ADMIN_PASSWORD` khi backend khởi động lần đầu với MongoDB chưa có AdminAccount; sau đó đổi mật khẩu trong trang Admin. Có thể tạo và khóa các tài khoản Admin riêng khác ngay trong cổng này. `GITHUB_OAUTH_ALLOWED_USERS` vẫn cấp quyền vào trang người dùng GitHub Actions, nhưng không thay thế thông tin đăng nhập Admin Portal. Cảnh báo trong ứng dụng được tạo khi webhook `workflow_run` hoàn tất và thỏa mãn quy tắc đã bật.

## Cấu trúc dự án

- `backend/`: REST API Express, GitHub integration và kết nối MongoDB.
- `frontend/`: giao diện dashboard React.
- `database/`: model và tiện ích khởi tạo dữ liệu.
- `docs/`: tài liệu yêu cầu, kiến trúc, cài đặt, API và webhook.
- `github/`: workflow và payload mẫu.
