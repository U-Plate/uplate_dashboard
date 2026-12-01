import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { groupsApi, type UserGroup } from '../api/groups';
import { Button } from '../components/Button';
import { DataTable, type Column } from '../components/DataTable';
import { GROUP_STATE_LABELS, formatLocalDay } from '../utils/groups';
import './SchoolwideCompetitions.css';
import './Groups.css';

export function GroupsPage() {
  const navigate = useNavigate();
  const [groups, setGroups] = useState<UserGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    groupsApi
      .list()
      .then(setGroups)
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Could not load groups.'))
      .finally(() => setLoading(false));
  }, []);

  const columns: Column<UserGroup>[] = [
    {
      header: 'Name',
      accessor: (row) => (
        <div>
          <strong>{row.name}</strong>
          {row.description && <div className="groups-muted">{row.description}</div>}
        </div>
      ),
    },
    { header: 'Status', accessor: (row) => <span className={`groups-state groups-state--${row.state}`}>{GROUP_STATE_LABELS[row.state]}</span> },
    { header: 'Joined group', accessor: (row) => row.counts.joined },
    { header: 'Weekly emails', accessor: (row) => (row.weeklyEnabled ? `${row.counts.weeklyOptedIn} opted in` : 'Paused') },
    { header: 'Responses', accessor: (row) => row.counts.responses },
    { header: 'Emails through', accessor: (row) => formatLocalDay(row.emailEndDate) },
  ];

  return (
    <div className="schoolwide-page">
      <header className="schoolwide-header">
        <div>
          <p className="schoolwide-eyebrow">Test groups</p>
          <h1>Groups</h1>
          <p>Share an enrollment link, then collect welcome and weekly feedback through an end date.</p>
        </div>
        <Button onClick={() => navigate('/groups/new')}>Create group</Button>
      </header>

      {error && <div className="schoolwide-alert" role="alert">{error}</div>}
      {loading ? (
        <div className="schoolwide-loading">Loading groups…</div>
      ) : error ? null : (
        <DataTable
          columns={columns}
          data={groups}
          onRowClick={(row) => navigate(`/groups/${row.id}`)}
          emptyMessage="No groups yet. Create one to get an enrollment link."
        />
      )}
    </div>
  );
}
