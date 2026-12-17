import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorState, Loading } from '../components/PageState.jsx';
import {
  getAdminOverview,
  getAlertHistory,
  getAlertRules,
  getManagedRepositories
} from '../services/adminApi.js';
import OverviewSection from './admin/sections/OverviewSection.jsx';
import AlertsSection from './admin/sections/AlertsSection.jsx';
import RepositoriesSection from './admin/sections/RepositoriesSection.jsx';
import ActivitySection from './admin/sections/ActivitySection.jsx';
import SettingsSection from './admin/sections/SettingsSection.jsx';
import TeamsSection from './admin/sections/TeamsSection.jsx';

export default function Admin({ user, activeSection, onNavigate }) {
  const [overview, setOverview] = useState(null);
  const [repositories, setRepositories] = useState([]);

  const [ruleData, setRuleData] = useState({
    rules: [],
    repositories: []
  });

  const [notifications, setNotifications] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const busyRef = useRef(false);
  const mountedRef = useRef(false);

  const loadAdminData = useCallback(async () => {
    const [
      overviewData,
      repositoryData,
      rulesData,
      notificationData
    ] = await Promise.all([
      getAdminOverview(),
      getManagedRepositories(),
      getAlertRules(),
      getAlertHistory()
    ]);

    if (!mountedRef.current) return;

    setOverview(overviewData);
    setRepositories(repositoryData);
    setRuleData(rulesData);
    setNotifications(notificationData?.items ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    let polling = false;
    mountedRef.current = true;

    async function initialize() {
      try {
        await loadAdminData();
      } catch (cause) {
        if (active) {
          setError(cause.message || 'Không thể tải dữ liệu quản trị.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    initialize();

    const timer = window.setInterval(async () => {
      if (!active || polling) return;
      polling = true;
      try {
        const result = await getAlertHistory();
        if (active) {
          setNotifications(result?.items ?? []);
        }
      } catch (cause) {
        if (active) {
          setError(cause.message || 'Không thể cập nhật lịch sử cảnh báo.');
        }
      } finally {
        polling = false;
      }
    }, 15000);

    return () => {
      active = false;
      mountedRef.current = false;
      window.clearInterval(timer);
    };
  }, [loadAdminData]);

  const perform = useCallback(async (action, successMessage) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      await action();
      await loadAdminData();
      if (mountedRef.current) {
        setMessage(successMessage);
      }
    } catch (cause) {
      if (mountedRef.current) {
        setError(cause.message || 'Đã xảy ra lỗi. Vui lòng thử lại.');
      }
    } finally {
      busyRef.current = false;
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  }, [loadAdminData]);

  if (loading) return <Loading />;
  if (error && !overview) return <ErrorState message={error} />;

  return (
    <div className="admin-page">
      {error && (
        <div className="notice error-notice" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="notice admin-success" role="status">
          {message}
        </div>
      )}

      {activeSection === 'overview' && (
        <OverviewSection
          user={user}
          overview={overview}
          onNavigate={onNavigate}
        />
      )}

      {activeSection === 'alerts' && (
        <AlertsSection
          ruleData={ruleData}
          notifications={notifications}
          busy={busy}
          perform={perform}
        />
      )}

      {activeSection === 'repositories' && (
        <RepositoriesSection repositories={repositories} busy={busy} perform={perform} />
      )}
      {activeSection === 'teams' && <TeamsSection busy={busy} perform={perform} />}
      {activeSection === 'activity' && <ActivitySection />}
      {activeSection === 'settings' && <SettingsSection user={user} />}
    </div>
  );
}