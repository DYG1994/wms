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
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { apiDownload, apiRequest, fmtQty, type PageResult } from '../api';
import { useAuth } from '../auth';
import { STOCKTAKE_STATUS_META, TXN_BIZ_TYPE_META } from '../constants';

export const StocktakePage: React.FC = () => {
  const qc = useQueryClient();
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const [bizNoFilter, setBizNoFilter] = useState('');
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersPageSize, setOrdersPageSize] = useState(10);
  const [txnsPage, setTxnsPage] = useState(1);
  const [txnsPageSize, setTxnsPageSize] = useState(10);
  const [exporting, setExporting] = useState(false);
  const [form] = Form.useForm();

  const { data: ordersData } = useQuery({
    queryKey: ['stocktake', ordersPage, ordersPageSize],
    queryFn: () =>
      apiRequest<PageResult<any>>(`/stocktake?page=${ordersPage}&pageSize=${ordersPageSize}`),
  });
  const orders = ordersData?.items ?? [];

  const { data: txnsData, isLoading: txnLoading } = useQuery({
    queryKey: ['txns', bizNoFilter, txnsPage, txnsPageSize],
    queryFn: () =>
      apiRequest<PageResult<any>>(
        `/inventory/txns?page=${txnsPage}&pageSize=${txnsPageSize}${
          bizNoFilter ? `&bizNo=${encodeURIComponent(bizNoFilter)}` : ''
        }`,
      ),
  });
  const txns = txnsData?.items ?? [];

  const { data: inventoryData } = useQuery({
    queryKey: ['inventory', 'options'],
    queryFn: () => apiRequest<PageResult<any>>('/inventory?pageSize=200'),
  });
  const inventory = inventoryData?.items ?? [];
  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiRequest<any[]>('/master/warehouses'),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['stocktake'] });
    qc.invalidateQueries({ queryKey: ['inventory'] });
    qc.invalidateQueries({ queryKey: ['txns'] });
    qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const createMutation = useMutation({
    mutationFn: (v: any) =>
      apiRequest('/stocktake', {
        method: 'POST',
        body: JSON.stringify({
          warehouseId: v.warehouseId,
          remark: v.remark ?? '',
          items: [{ inventoryId: v.inventoryId, countedQty: String(v.countedQty) }],
        }),
      }),
    onSuccess: () => {
      message.success('盘点单已创建');
      setOpen(false);
      form.resetFields();
      invalidateAll();
    },
    onError: (e: Error) => message.error(e.message),
  });

  const completeMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`/stocktake/${id}/complete`, { method: 'POST' }),
    onSuccess: () => {
      message.success('盘点已过账，差异已写入 ADJUST 账本');
      invalidateAll();
    },
    onError: (e: Error) => message.error(e.message),
  });

  const handleExportTxns = async () => {
    setExporting(true);
    try {
      await apiDownload(
        `/inventory/txns/export?${bizNoFilter ? `bizNo=${encodeURIComponent(bizNoFilter)}` : ''}`,
        `库存流水-${dayjs().format('YYYYMMDD-HHmmss')}.csv`,
      );
      message.success('已导出当前筛选结果（最多 5000 行）');
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card>
      <Tabs
        items={[
          {
            key: 'txns',
            label: '库存流水账本',
            children: (
              <>
                <div style={{ marginBottom: 12 }}>
                  <Space>
                    <Input.Search
                      allowClear
                      placeholder="按单据号检索"
                      style={{ width: 260 }}
                      onSearch={(v) => {
                        setBizNoFilter(v);
                        setTxnsPage(1);
                      }}
                    />
                    <Button
                      icon={<DownloadOutlined />}
                      loading={exporting}
                      onClick={handleExportTxns}
                    >
                      导出 CSV
                    </Button>
                  </Space>
                </div>
                <Table
                  rowKey="id"
                  size="small"
                  loading={txnLoading}
                  dataSource={txns}
                  pagination={{
                    current: txnsPage,
                    pageSize: txnsPageSize,
                    total: txnsData?.total ?? 0,
                    showSizeChanger: true,
                    pageSizeOptions: [10, 20, 50],
                    showTotal: (total) => `共 ${total} 条`,
                    onChange: (nextPage, nextSize) => {
                      setTxnsPage(nextPage);
                      setTxnsPageSize(nextSize);
                    },
                  }}
                  columns={[
                    {
                      title: '业务类型',
                      dataIndex: 'bizType',
                      render: (v: string) => {
                        const m = TXN_BIZ_TYPE_META[v] ?? { label: v, color: 'default' };
                        return <Tag color={m.color}>{m.label}</Tag>;
                      },
                    },
                    { title: '关联单号', dataIndex: 'bizNo' },
                    { title: '仓库', dataIndex: 'warehouseName' },
                    { title: '库位', dataIndex: 'locationCode' },
                    { title: 'SKU', render: (_, r) => `${r.skuCode} · ${r.skuName}` },
                    {
                      title: '实物变动',
                      dataIndex: 'deltaOnHand',
                      render: (v: string) => {
                        const n = Number(v);
                        return (
                          <Typography.Text type={n > 0 ? 'success' : n < 0 ? 'danger' : 'secondary'}>
                            {n > 0 ? `+${fmtQty(v)}` : fmtQty(v)}
                          </Typography.Text>
                        );
                      },
                    },
                    {
                      title: '锁定变动',
                      dataIndex: 'deltaLocked',
                      render: (v: string) => (Number(v) === 0 ? '0' : fmtQty(v)),
                    },
                    { title: '结存在库', dataIndex: 'afterOnHand', render: (v) => fmtQty(v) },
                    { title: '结存可用', dataIndex: 'afterAvailable', render: (v) => fmtQty(v) },
                    { title: '备注', dataIndex: 'remark' },
                    {
                      title: '时间',
                      dataIndex: 'createdAt',
                      render: (v: string) => dayjs(v).format('MM-DD HH:mm:ss'),
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'stocktake',
            label: '盘点单',
            children: (
              <>
                <div style={{ marginBottom: 12 }}>
                  {can('stocktake:manage') && (
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
                      新建盘点单
                    </Button>
                  )}
                </div>
                <Table
                  rowKey="id"
                  size="small"
                  dataSource={orders}
                  pagination={{
                    current: ordersPage,
                    pageSize: ordersPageSize,
                    total: ordersData?.total ?? 0,
                    showSizeChanger: true,
                    pageSizeOptions: [10, 20, 50],
                    showTotal: (total) => `共 ${total} 条`,
                    onChange: (nextPage, nextSize) => {
                      setOrdersPage(nextPage);
                      setOrdersPageSize(nextSize);
                    },
                  }}
                  expandable={{
                    expandedRowRender: (r) => (
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        dataSource={r.items ?? []}
                        columns={[
                          { title: '库位', dataIndex: 'locationCode' },
                          { title: 'SKU', render: (_: unknown, x: any) => `${x.skuCode} · ${x.skuName}` },
                          { title: '账面数', dataIndex: 'systemQty', render: (v) => fmtQty(v) },
                          { title: '实盘数', dataIndex: 'countedQty', render: (v) => fmtQty(v) },
                          {
                            title: '盘盈/盘亏',
                            dataIndex: 'diffQty',
                            render: (v: string) => {
                              const n = Number(v);
                              return (
                                <Typography.Text type={n > 0 ? 'success' : n < 0 ? 'danger' : 'secondary'}>
                                  {n > 0 ? `+${fmtQty(v)}` : fmtQty(v)}
                                </Typography.Text>
                              );
                            },
                          },
                        ]}
                      />
                    ),
                  }}
                  columns={[
                    { title: '盘点单号', dataIndex: 'orderNo' },
                    { title: '仓库', dataIndex: 'warehouseName' },
                    {
                      title: '状态',
                      dataIndex: 'status',
                      render: (v: string) => {
                        const m = STOCKTAKE_STATUS_META[v] ?? { label: v, color: 'default' };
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
                        r.status === 'DRAFT' && can('stocktake:manage') ? (
                          <Popconfirm
                            title="确认过账并按盘点差异调整库存？"
                            onConfirm={() => completeMutation.mutate(r.id)}
                          >
                            <Button type="link" size="small">
                              过账调整
                            </Button>
                          </Popconfirm>
                        ) : (
                          '-'
                        ),
                    },
                  ]}
                />
              </>
            ),
          },
        ]}
      />

      <Modal
        title="新建盘点单"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ warehouseId: warehouses[0]?.id }}
          onFinish={(v: any) => createMutation.mutate(v)}
        >
          <Form.Item name="warehouseId" label="仓库" rules={[{ required: true }]}>
            <Select options={warehouses.map((w) => ({ value: w.id, label: w.name }))} />
          </Form.Item>
          <Form.Item name="inventoryId" label="盘点库存项" rules={[{ required: true }]}>
            <Select
              options={inventory.map((it) => ({
                value: it.id,
                label: `${it.locationCode} | ${it.skuCode} ${it.skuName} (账面 ${fmtQty(it.onHandQty)})`,
              }))}
            />
          </Form.Item>
          <Form.Item name="countedQty" label="实盘数量" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
