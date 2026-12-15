import { useState } from 'react';
import { ErrorState, Loading } from '../components/PageState.jsx';
import WorkflowTable from '../components/WorkflowTable.jsx';
import useWorkflowRuns from '../hooks/useWorkflowRuns.js';

export default function WorkflowRuns() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const params = new URLSearchParams({ page: String(page), limit: '50' });
  if (status) params.set('status', status);
  if (search) params.set('q', search);
  const query = params.toString();
  const { data, loading, error } = useWorkflowRuns(query);
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Tất cả lượt chạy quy trình</h2>
          <p className="muted">Lọc theo trạng thái thực thi. Tự cập nhật mỗi 15 giây khi trang đang mở.</p>
        </div>
        <form className="runs-filter-controls" onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(searchInput.trim());
        }}>
          <input
            className="select"
            type="search"
            aria-label="Tìm lượt chạy quy trình"
            placeholder="Tên quy trình, nhánh, người chạy, kho lưu trữ..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <select
            className="select"
            aria-label="Lọc theo trạng thái"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="completed">Hoàn tất</option>
            <option value="in_progress">Đang chạy</option>
            <option value="queued">Đang chờ</option>
          </select>
          <button type="submit" className="button primary button-sm">Tìm kiếm</button>
        </form>
      </div>
      {error ? <ErrorState message={error} /> : loading || !data ? <Loading /> : (
        <>
          <WorkflowTable runs={data.items} />
          <div className="runs-pagination">
            <span className="table-summary">
              Hiển thị {data.total === 0 ? 0 : (data.page - 1) * data.limit + 1}–{Math.min(data.page * data.limit, data.total)} / {data.total} lượt chạy
              {' · '}Trang {data.page} / {Math.max(1, data.pages)}
            </span>
            <div className="button-row">
              <button
                type="button"
                className="button secondary"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => current - 1)}
              >
                Trước
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={page >= data.pages || loading}
                onClick={() => setPage((current) => current + 1)}
              >
                Sau
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
