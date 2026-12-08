import { Ban, CheckCircle2, FileText, UserCheck } from 'lucide-react';
import styles from '../../pages/Admin.module.css';
import { formatDate } from '../../utils/format.js';
import { TableSkeleton } from '../skeletons/TableSkeleton.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Pagination } from '../ui/Pagination.jsx';
import { Select } from '../ui/Select.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';
import { TextField } from '../ui/TextField.jsx';
import { AdminMenu } from './AdminMenu.jsx';

export function AdminUsers({
  users,
  filteredCount,
  pagedUsers,
  search,
  roleFilter,
  statusFilter,
  onSearchChange,
  onRoleFilterChange,
  onStatusFilterChange,
  onResetFilters,
  page,
  pages,
  onPageChange,
  onViewUserReports,
  onToggleBanUser,
  onPromoteUser,
}) {
  return (
    <section aria-label="Accounts" className={styles.card}>
      <div className={styles.usersFilterBar}>
        <TextField
          label="Search users"
          type="search"
          placeholder="Name, email, or USN"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />

        <Select
          label="Role"
          value={roleFilter}
          onChange={(e) => onRoleFilterChange(e.target.value)}
        >
          <option value="">All roles</option>
          <option value="student">Student</option>
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </Select>

        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="banned">Disabled</option>
        </Select>
      </div>

      {users.loading ? (
        <TableSkeleton rows={5} />
      ) : users.error ? (
        <ErrorState message="Could not load users." onRetry={users.reload} />
      ) : filteredCount === 0 ? (
        <EmptyState
          embedded
          message="No accounts match your filters."
          onAction={onResetFilters}
          actionLabel="Reset filters"
        />
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">USN</th>
                  <th scope="col">Role</th>
                  <th scope="col">Reports</th>
                  <th scope="col">Joined</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedUsers.map((u) => (
                  <tr key={u._id}>
                    <td>{u.name}</td>
                    <td className="mono">{u.email}</td>
                    <td className="mono">{u.usn || 'None'}</td>
                    <td className={styles.roleCell}>{u.role}</td>
                    <td className="mono">{u.reportsCount ?? 0}</td>
                    <td className={styles.dateCell}>{formatDate(u.createdAt)}</td>
                    <td>
                      <StatusLabel
                        status={u.isBanned ? 'rejected' : 'open'}
                        label={u.isBanned ? 'Disabled' : 'Active'}
                      />
                    </td>
                    <td>
                      <AdminMenu
                        label={`Actions for ${u.name}`}
                        items={[
                          {
                            id: 'view-reports',
                            label: 'View reports',
                            icon: FileText,
                            onClick: () => onViewUserReports(u),
                          },
                          ...(!u.isPrimaryAdmin
                            ? [
                                {
                                  id: 'toggle-ban',
                                  label: u.isBanned ? 'Enable account' : 'Disable account',
                                  icon: u.isBanned ? CheckCircle2 : Ban,
                                  tone: u.isBanned ? 'default' : 'danger',
                                  onClick: () => onToggleBanUser(u),
                                },
                              ]
                            : []),
                          ...(u.role !== 'admin' && !u.isPrimaryAdmin
                            ? [
                                {
                                  id: 'make-admin',
                                  label: 'Make admin',
                                  icon: UserCheck,
                                  tone: 'danger',
                                  onClick: () => onPromoteUser(u),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPageChange={onPageChange} />
        </>
      )}
    </section>
  );
}
