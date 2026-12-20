import React, { useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { apiRequest, fmtQty, type PageResult } from '../api';
import { useAuth } from '../auth';
import { INBOUND_STATUS_META, INBOUND_TYPE_LABELS } from '../constants';

export const InboundPage: React.FC = () => {
  const qc = useQueryClient();
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['inbound', page, pageSize],
    queryFn: () => apiRequest<PageResult<any>>(`/inbound?page=${page}&pageSize=${pageSize}`),
  });
  const orders = data?.items ?? [];
  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiRequest<any[]>('/master/warehouses'),
  });
  const { data: skus = [] } = useQuery({
    queryKey: ['skus'],
    queryFn: () => apiRequest<any[]>('/master/skus'),
  });
  const { data: locations = [] } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiRequest<any[]>('/master/locations'),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['inbound'] });
    qc.invalidateQueries({ queryKey: ['inventory'] });
    qc.invalidateQueries({ queryKey: ['txns'] });
    qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const createMutation = useMutation({
    mutationFn: (v: any) =>
      apiRequest('/inbound', {
        method: 'POST',
        body: JSON.stringify({
          ...v,
          items: (v.items ?? []).map((it: any) => ({
            ...it,
            plannedQty: String(it.plannedQty),
          })),
        }),
      }),
    onSuccess: () => {
      message.success('入库单已创建');
      setOpen(false);
      form.resetFields();
      invalidateAll();
    },
    onError: (e: Error) => message.error(e.message),
  });

  const confirmMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/inbound/${id}/confirm`, { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: () => {
      message.success('入库单已确认上架，库存已实时入账');
      invalidateAll();
    },
    onError: (e: Error) => message.error(e.message),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`/inbound/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      message.success('入库单已取消');
      invalidateAll();
    },
    onError: (e: Error) => message.error(e.message),
  });

  return (
    <Card
      title="入库单管理"
      extra={
        can('order:create') ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            新建入库单
          </Button>
        ) : null
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={orders}
        pagination={{
          current: page,
          pageSize,
          total: data?.total ?? 0,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          showTotal: (total) => `共 ${total} 条`,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          },
        }}
        expandable={{
          expandedRowRender: (record) => (
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={record.items ?? []}
              columns={[
                { title: 'SKU', render: (_: unknown, r: any) => `${r.skuCode} · ${r.skuName}` },
                { title: '目标库位', dataIndex: 'locationCode' },
                { title: '批次号', dataIndex: 'batchNo', render: (v) => v || '-' },
                { title: '计划数量', dataIndex: 'plannedQty', render: (v) => fmtQty(v) },
                { title: '实收数量', dataIndex: 'receivedQty', render: (v) => fmtQty(v) },
                { title: '单位', dataIndex: 'unit' },
              ]}
            />
          ),
        }}
        columns={[
          { title: '入库单号', dataIndex: 'orderNo' },
          { title: '仓库', dataIndex: 'warehouseName' },
          { title: '类型', dataIndex: 'type', render: (v: string) => INBOUND_TYPE_LABELS[v] ?? v },
          { title: '供应商', dataIndex: 'supplierName', render: (v) => v || '-' },
          {
            title: '状态',
            dataIndex: 'status',
            render: (v: string) => {
              const m = INBOUND_STATUS_META[v] ?? { label: v, color: 'default' };
              return <Tag color={m.color}>{m.label}</Tag>;
            },
          },
          { title: '备注', dataIndex: 'remark', render: (v) => v || '-' },
          {
            title: '创建时间',
            dataIndex: 'createdAt',
            render: (v: string) => dayjs(v).format('MM-DD HH:mm'),
          },
          {
            title: '操作',
            render: (_, r) =>
              r.status === 'DRAFT' && can('order:operate') ? (
                <Space>
                  <Popconfirm
                    title="确认全部实收上架并写入库存账本？"
                    onConfirm={() => confirmMutation.mutate(r.id)}
                  >
                    <Button type="link" size="small">
                      确认入库
                    </Button>
                  </Popconfirm>
                  <Popconfirm title="确认取消该入库单？" onConfirm={() => cancelMutation.mutate(r.id)}>
                    <Button type="link" danger size="small">
                      取消
                    </Button>
                  </Popconfirm>
                </Space>
              ) : (
                '-'
              ),
          },
        ]}
      />

      <Modal
        title="新建入库单"
        width={760}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            warehouseId: warehouses[0]?.id,
            type: 'PURCHASE',
            items: [{ plannedQty: 10 }],
          }}
          onFinish={(v: any) => createMutation.mutate(v)}
        >
          <Space style={{ display: 'flex' }} align="start" size="middle">
            <Form.Item name="warehouseId" label="仓库" rules={[{ required: true }]} style={{ width: 220 }}>
              <Select options={warehouses.map((w) => ({ value: w.id, label: w.name }))} />
            </Form.Item>
            <Form.Item name="type" label="入库类型" style={{ width: 180 }}>
              <Select options={Object.entries(INBOUND_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v }))} />
            </Form.Item>
            <Form.Item name="supplierName" label="供应商" style={{ width: 260 }}>
              <Input placeholder="可选" />
            </Form.Item>
          </Space>

          <Form.Item name="remark" label="备注">
            <Input />
          </Form.Item>

          <Form.List name="items">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...rest }) => (
                  <Space key={key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                    <Form.Item
                      {...rest}
                      name={[name, 'skuId']}
                      rules={[{ required: true, message: '请选择SKU' }]}
                    >
                      <Select
                        placeholder="选择 SKU"
                        style={{ width: 210 }}
                        options={skus.map((s) => ({ value: s.id, label: `${s.skuCode} ${s.name}` }))}
                      />
                    </Form.Item>
                    <Form.Item
                      {...rest}
                      name={[name, 'locationId']}
                      rules={[{ required: true, message: '请选择库位' }]}
                    >
                      <Select
                        placeholder="目标库位"
                        style={{ width: 140 }}
                        options={locations.map((l) => ({ value: l.id, label: l.code }))}
                      />
                    </Form.Item>
                    <Form.Item {...rest} name={[name, 'batchNo']}>
                      <Input placeholder="批次号(可选)" style={{ width: 130 }} />
                    </Form.Item>
                    <Form.Item
                      {...rest}
                      name={[name, 'plannedQty']}
                      rules={[{ required: true, message: '数量' }]}
                    >
                      <InputNumber min={0.0001} placeholder="数量" style={{ width: 110 }} />
                    </Form.Item>
                    {fields.length > 1 && <MinusCircleOutlined onClick={() => remove(name)} />}
                  </Space>
                ))}
                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ plannedQty: 1 })}>
                  添加明细行
                </Button>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>
    </Card>
  );
};
