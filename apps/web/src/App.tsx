import React, { useEffect, useState } from 'react';
import { Avatar, Button, Form, Input, Layout, Menu, Modal, Space, Tag, Typography, message } from 'antd';
import {
  ApiOutlined,
  AppstoreOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  DownloadOutlined,
  FileSearchOutlined,
  KeyOutlined,
  LogoutOutlined,
  TeamOutlined,
  UploadOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from './api';
import {
  AuthContext,
  clearSession,
  getStoredUser,
  getToken,
  hasPermission,
  setSession,
  type AuthUser,
} from './auth';
import { USER_ROLE_LABELS } from './constants';
import { DashboardPage } from './pages/DashboardPage';
import { MasterPage } from './pages/MasterPage';
import { InboundPage } from './pages/InboundPage';
import { OutboundPage } from './pages/OutboundPage';
import { InventoryPage } from './pages/InventoryPage';
import { StocktakePage } from './pages/StocktakePage';
import { UsersPage } from './pages/UsersPage';
import { LoginPage } from './pages/LoginPage';

const { Header, Sider, Content } = Layout;

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': '工作台总览',
  '/master': '基础资料（仓库 / 库区 / 库位 / SKU）',
  '/inbound': '入库管理',
  '/outbound': '出库管理',
  '/inventory': '实时库存与移库',
  '/stocktake': '库存流水与盘点',
  '/users': '账号与角色权限',
};

interface AppLayoutProps {
  user: AuthUser | null;
  onLogout: () => void;
  onChangePassword: () => void;
}

function AppLayout({ user, onLogout, onChangePassword }: AppLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const can = (permission: Parameters<typeof hasPermission>[1]) =>
    hasPermission(user?.role, permission);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} width={220}>
        <div className="wms-logo">{collapsed ? 'WMS' : 'WMS 仓库管理系统'}</div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          onClick={({ key }: { key: string }) => navigate(key)}
          items={[
            { key: '/dashboard', icon: <DashboardOutlined />, label: '工作台' },
            { key: '/inbound', icon: <DownloadOutlined />, label: '入库管理' },
            { key: '/outbound', icon: <UploadOutlined />, label: '出库管理' },
            { key: '/inventory', icon: <AppstoreOutlined />, label: '实时库存' },
            { key: '/stocktake', icon: <FileSearchOutlined />, label: '盘点与流水' },
            { key: '/master', icon: <DatabaseOutlined />, label: '基础资料' },
            ...(can('user:manage')
              ? [{ key: '/users', icon: <TeamOutlined />, label: '账号管理' }]
              : []),
          ]}
        />
      </Sider>

      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          <Typography.Title level={5} style={{ margin: 0 }}>
            {PAGE_TITLES[location.pathname] ?? 'WMS 仓库管理系统'}
          </Typography.Title>
          <Space size={12}>
            <Tag color="blue">TypeScript + MySQL 8.0</Tag>
            <Button
              size="small"
              icon={<ApiOutlined />}
              href="http://127.0.0.1:3000/docs"
              target="_blank"
            >
              Swagger 文档
            </Button>
            <Space size={6}>
              <Avatar size="small" icon={<UserOutlined />} />
              <Typography.Text>{user?.displayName || user?.username || '未登录'}</Typography.Text>
              {user && <Tag>{USER_ROLE_LABELS[user.role] ?? user.role}</Tag>}
            </Space>
            <Button size="small" icon={<KeyOutlined />} onClick={onChangePassword}>
              修改密码
            </Button>
            <Button size="small" danger icon={<LogoutOutlined />} onClick={onLogout}>
              退出登录
            </Button>
          </Space>
        </Header>

        <Content style={{ padding: 20 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(() => Boolean(getToken()));
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdForm] = Form.useForm();

  useEffect(() => {
    const onUnauthorized = () => {
      setAuthed(false);
      setUser(null);
    };
    window.addEventListener('wms:unauthorized', onUnauthorized);
    return () => window.removeEventListener('wms:unauthorized', onUnauthorized);
  }, []);

  useEffect(() => {
    if (!authed) return;
    let cancelled = false;
    apiRequest<AuthUser>('/auth/me')
      .then((profile) => {
        if (cancelled) return;
        setUser(profile);
        const token = getToken();
        if (token) setSession(token, profile);
      })
      .catch(() => {
        if (cancelled) return;
        clearSession();
        setAuthed(false);
        setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [authed]);

  const handleLogout = () => {
    clearSession();
    setAuthed(false);
    setUser(null);
    message.success('已退出登录');
  };

  const handleChangePassword = async (values: { oldPassword: string; newPassword: string }) => {
    setPwdSaving(true);
    try {
      await apiRequest('/auth/password', {
        method: 'POST',
        body: JSON.stringify({
          oldPassword: values.oldPassword,
          newPassword: values.newPassword,
        }),
      });
      message.success('密码已修改，请使用新密码重新登录');
      setPwdOpen(false);
      pwdForm.resetFields();
      handleLogout();
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setPwdSaving(false);
    }
  };

  const can = (permission: Parameters<typeof hasPermission>[1]) =>
    hasPermission(user?.role, permission);

  return (
    <AuthContext.Provider value={{ user, can }}>
      <Routes>
        <Route
          path="/login"
          element={
            authed ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <LoginPage
                onSuccess={(profile) => {
                  setUser(profile);
                  setAuthed(true);
                }}
              />
            )
          }
        />

        <Route
          element={
            authed ? (
              <AppLayout
                user={user}
                onLogout={handleLogout}
                onChangePassword={() => setPwdOpen(true)}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/inbound" element={<InboundPage />} />
          <Route path="/outbound" element={<OutboundPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/stocktake" element={<StocktakePage />} />
          <Route path="/master" element={<MasterPage />} />
          <Route
            path="/users"
            element={can('user:manage') ? <UsersPage /> : <Navigate to="/dashboard" replace />}
          />
        </Route>

        <Route path="*" element={<Navigate to={authed ? '/dashboard' : '/login'} replace />} />
      </Routes>

      <Modal
        title="修改密码"
        open={pwdOpen}
        onCancel={() => setPwdOpen(false)}
        onOk={() => pwdForm.submit()}
        confirmLoading={pwdSaving}
        destroyOnHidden
      >
        <Form form={pwdForm} layout="vertical" onFinish={handleChangePassword}>
          <Form.Item
            name="oldPassword"
            label="原密码"
            rules={[{ required: true, message: '请输入原密码' }]}
          >
            <Input.Password placeholder="请输入原密码" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 8, message: '至少 8 位' },
              { pattern: /^(?=.*[A-Za-z])(?=.*\d).+$/, message: '需同时包含字母和数字' },
            ]}
          >
            <Input.Password placeholder="至少 8 位，含字母和数字" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="确认新密码"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: '请再次输入新密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('两次输入的密码不一致'));
                },
              }),
            ]}
          >
            <Input.Password placeholder="再次输入新密码" />
          </Form.Item>
        </Form>
      </Modal>
    </AuthContext.Provider>
  );
}
