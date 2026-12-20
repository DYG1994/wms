import React, { useState } from 'react';
import { Button, Card, Form, Input, Modal, Select, Space, Switch, Table, Tag, Typography, message } from 'antd';
import { KeyOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { apiRequest } from '../api';
import { USER_ROLE_LABELS } from '../constants';
import { useAuth } from '../auth';

interface UserRow {
  id: number;
  username: string;
  displayName: string;
  role: string;
  status: number;
  lastLoginAt: string | null;
  createdAt: string;
}

export const UsersPage: React.FC = () => {
  const qc = useQueryClient();
  const { user: currentUser } = useAuth();
  const [createOpen, setCreateOpen] = useState(false);
  const [pwdTarget, setPwdTarget] = useState<UserRow | null>(null);
  const [createForm] = Form.useForm();
  const [pwdForm] = Form.useForm();

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => apiRequest<UserRow[]>('/users'),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['users'] });

  const createMutation = useMutation({
    mutationFn: (v: { username: string; password: string; displayName?: string; role: string }) =>
      apiRequest('/users', { method: 'POST', body: JSON.stringify(v) }),
    onSuccess: () => {
      message.success('账号已创建');
      setCreateOpen(false);
      createForm.resetFields();
      refresh();
    },
    onError: (e: Error) => message.error(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Record<string, unknown> }) =>
      apiRequest(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
    onSuccess: () => refresh(),
    onError: (e: Error) => message.error(e.message),
  });

  return (
    <Card
      title="账号与角色权限"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          新建账号
        </Button>
      }
    >
      <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
        角色权限：系统管理员可管理基础资料与账号；仓库主管可建单、盘点、过账；仓库操作员可执行入库、出库、移库等现场作业。
      </Typography.Paragraph>

      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={rows}
        columns={[
          { title: '用户名', dataIndex: 'username' },
          { title: '姓名', dataIndex: 'displayName', render: (v) => v || '-' },
          {
            title: '角色',
            dataIndex: 'role',
            render: (v: string, r) => (
              <Select
                size="small"
                value={v}
                style={{ width: 130 }}
                disabled={r.id === currentUser?.id}
                options={Object.entries(USER_ROLE_LABELS).map(([key, label]) => ({
                  value: key,
                  label,
                }))}
                onChange={(role) => updateMutation.mutate({ id: r.id, patch: { role } })}
              />
            ),
          },
          {
            title: '状态',
            dataIndex: 'status',
            render: (v: number, r) => (
              <Space size={6}>
                <Switch
                  size="small"
                  checked={v === 1}
                  disabled={r.id === currentUser?.id}
                  onChange={(checked) =>
                    updateMutation.mutate({ id: r.id, patch: { status: checked ? 1 : 0 } })
                  }
                />
                <Tag color={v === 1 ? 'green' : 'default'}>{v === 1 ? '启用' : '停用'}</Tag>
              </Space>
            ),
          },
          {
            title: '最近登录',
            dataIndex: 'lastLoginAt',
            render: (v: string | null) => (v ? dayjs(v).format('MM-DD HH:mm') : '从未登录'),
          },
          {
            title: '创建时间',
            dataIndex: 'createdAt',
            render: (v: string) => dayjs(v).format('YYYY-MM-DD'),
          },
          {
            title: '操作',
            render: (_, r) => (
              <Button
                type="link"
                size="small"
                icon={<KeyOutlined />}
                onClick={() => {
                  setPwdTarget(r);
                  pwdForm.resetFields();
                }}
              >
                重置密码
              </Button>
            ),
          },
        ]}
      />

      <Modal
        title="新建账号"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={createMutation.isPending}
      >
        <Form
          form={createForm}
          layout="vertical"
          initialValues={{ role: 'OPERATOR' }}
          onFinish={(v) => createMutation.mutate(v)}
        >
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, message: '请输入用户名' }, { min: 3, message: '至少 3 个字符' }]}
          >
            <Input placeholder="登录账号，如 zhangsan" />
          </Form.Item>
          <Form.Item name="displayName" label="姓名">
            <Input placeholder="可选，默认与用户名一致" />
          </Form.Item>
          <Form.Item
            name="password"
            label="初始密码"
            rules={[{ required: true, message: '请输入初始密码' }, { min: 6, message: '至少 6 位' }]}
          >
            <Input.Password placeholder="至少 6 位" />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true }]}>
            <Select
              options={Object.entries(USER_ROLE_LABELS).map(([value, label]) => ({ value, label }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`重置密码：${pwdTarget?.displayName || pwdTarget?.username || ''}`}
        open={!!pwdTarget}
        onCancel={() => setPwdTarget(null)}
        onOk={() => pwdForm.submit()}
        confirmLoading={updateMutation.isPending}
      >
        <Form
          form={pwdForm}
          layout="vertical"
          onFinish={(v: { password: string }) =>
            updateMutation.mutate(
              { id: pwdTarget!.id, patch: { password: v.password } },
              {
                onSuccess: () => {
                  message.success('密码已重置');
                  setPwdTarget(null);
                  pwdForm.resetFields();
                },
              },
            )
          }
        >
          <Form.Item
            name="password"
            label="新密码"
            rules={[{ required: true, message: '请输入新密码' }, { min: 6, message: '至少 6 位' }]}
          >
            <Input.Password placeholder="至少 6 位" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
