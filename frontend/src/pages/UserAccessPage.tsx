import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { usersApi } from '../services/api';
import type { ManagedUser, UserRole, Warehouse } from '../types';

export function UserAccessPage() {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<UserRole>('WAREHOUSE');
  const { data: users = [], isLoading: usersLoading, isError: usersError } = useQuery({
    queryKey: ['users'],
    queryFn: usersApi.list,
  });
  const { data: warehouses = [], isLoading: warehousesLoading, isError: warehousesError } = useQuery({
    queryKey: ['users', 'warehouses'],
    queryFn: usersApi.warehouses,
  });
  const createUser = useMutation({
    mutationFn: usersApi.create,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('User account created');
    },
    onError: (error) => {
      const message = isAxiosError<{ error?: string }>(error)
        ? error.response?.data?.error
        : undefined;
      toast.error(message || 'Could not create the user account');
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const warehouseId = String(form.get('warehouseId') || '');
    const password = String(form.get('password') || '');
    if (new TextEncoder().encode(password).length > 72) {
      toast.error('Password must be 72 bytes or fewer');
      return;
    }
    createUser.mutate({
      name: String(form.get('name') || '').trim(),
      email: String(form.get('email') || '').trim(),
      password,
      role,
      ...(warehouseId ? { warehouseId } : {}),
    }, {
      onSuccess: () => {
        formElement.reset();
        setRole('WAREHOUSE');
      },
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="fade-up">
        <h1 className="page-title" style={{ fontSize: 24 }}>User access</h1>
        <p style={{ fontSize: 13, color: 'var(--sand)', marginTop: 5 }}>
          Create accounts and assign a role and warehouse. Users sign in with their email and password.
        </p>
      </div>

      <section className="card-solid fade-up stagger-1" style={{ padding: 20 }}>
        <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--wheat)', marginBottom: 16 }}>Create account</h2>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
              Full name *
              <input name="name" className="input" required minLength={2} maxLength={120} style={{ display: 'block', marginTop: 6 }} />
            </label>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
              Email *
              <input name="email" type="email" className="input" required maxLength={255} style={{ display: 'block', marginTop: 6 }} />
            </label>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
              Temporary password *
              <input name="password" type="password" className="input" required minLength={12} maxLength={72} style={{ display: 'block', marginTop: 6 }} />
              <span style={{ display: 'block', fontSize: 10, opacity: 0.65, marginTop: 4 }}>12–72 characters.</span>
            </label>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
              Role *
              <select
                name="role"
                value={role}
                onChange={(event) => setRole(event.target.value as UserRole)}
                className="input"
                style={{ display: 'block', marginTop: 6 }}
              >
                <option value="WAREHOUSE">Warehouse</option>
                <option value="MANAGER">Manager</option>
                <option value="ADMIN">Admin</option>
              </select>
            </label>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
              Assigned warehouse {role !== 'ADMIN' ? '*' : '(optional)'}
              <select
                name="warehouseId"
                className="input"
                required={role !== 'ADMIN'}
                disabled={warehousesLoading || warehousesError || warehouses.length === 0}
                style={{ display: 'block', marginTop: 6 }}
              >
                <option value="">Select a warehouse</option>
                {warehouses.map((warehouse: Pick<Warehouse, 'id' | 'name'>) => (
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>
                ))}
              </select>
            </label>
          </div>

          {warehousesError && <p role="alert" style={{ fontSize: 12, color: '#e88878' }}>Could not load warehouses.</p>}
          {!warehousesLoading && !warehousesError && warehouses.length === 0 && (
            <p role="alert" style={{ fontSize: 12, color: '#e88878' }}>Create an active warehouse before assigning Manager or Warehouse accounts.</p>
          )}
          <button type="submit" disabled={createUser.isPending || warehousesLoading || warehousesError || (role !== 'ADMIN' && !warehouses.length)} className="btn-primary" style={{ alignSelf: 'flex-start', justifyContent: 'center' }}>
            {createUser.isPending ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      </section>

      <section className="card-solid fade-up stagger-2" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '15px 18px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
          <h2 style={{ fontSize: 13, fontWeight: 600, color: 'var(--wheat)' }}>Accounts</h2>
        </div>
        {usersError ? (
          <p role="alert" style={{ padding: 20, fontSize: 12, color: '#e88878' }}>Could not load user accounts.</p>
        ) : usersLoading ? (
          <p style={{ padding: 20, fontSize: 12, color: 'var(--sand)' }}>Loading accounts…</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead><tr>{['Name', 'Email', 'Role', 'Warehouse', 'Status'].map((label) => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>
                {(users as ManagedUser[]).map((user) => (
                  <tr key={user.id}>
                    <td style={{ color: 'var(--cream)', fontWeight: 500 }}>{user.name}</td>
                    <td style={{ color: 'var(--sand)', fontSize: 12 }}>{user.email}</td>
                    <td><span className={user.role === 'ADMIN' ? 'badge-blue' : user.role === 'MANAGER' ? 'badge-green' : 'badge-amber'}>{user.role}</span></td>
                    <td style={{ color: 'var(--sand)', fontSize: 12 }}>{user.warehouse?.name ?? 'All warehouses'}</td>
                    <td><span className={user.isActive ? 'badge-green' : 'badge-gray'}>{user.isActive ? 'Active' : 'Inactive'}</span></td>
                  </tr>
                ))}
                {!users.length && <tr><td colSpan={5} style={{ padding: 24, textAlign: 'center', color: 'var(--sand)' }}>No user accounts found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
