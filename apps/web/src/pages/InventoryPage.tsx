import React, { useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import { DownloadOutlined, SwapOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { apiDownload, apiRequest, fmtQty, type PageResult } from '../api';
import { QUALITY_STATUS_META } from '../constants';

export const InventoryPage: React.FC = () => {
  const qc = useQueryClient();
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [exporting, setExporting] = useState(false);
  const [moveTarget, setMoveTarget] = useState<any>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', keyword, page, pageSize],
    queryFn: () =>
      apiRequest<PageResult<any>>(
        `/inventory?page=${page}&pageSize=${pageSize}${
          keyword ? `&keyword=${encodeURIComponent(keyword)}` : ''
        }`,
      ),
  });
  const items = data?.items ?? [];
  const { data: locations = [] } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiRequest<any[]>('/master/locations'),
  });

  const moveMutation = useMutation({
    mutationFn: (v: any) =>
      apiRequest('/inventory/move', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: moveTarget.id,
          targetLocationId: v.targetLocationId,
          qty: String(v.qty),
          remark: v.remark ?? '',
        }),
      }),
    onSuccess: () => {
      message.success('移库成功，已同步写入迁出/迁入流水');
      setMoveTarget(null);
      form.resetFields();
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['txns'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (e: Error) => message.error(e.message),
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      await apiDownload(
        `/inventory/export?${keyword ? `keyword=${encodeURIComponent(keyword)}` : ''}`,
        `实时库存-${dayjs().format('YYYYMMDD-HHmmss')}.csv`,
      );
      message.success('已导出当前筛选结果（最多 5000 行）');
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card
      title="实时库存"
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder="搜索 SKU / 名称 / 库位"
            style={{ width: 260 }}
            onSearch={(v) => {
              setKeyword(v);
              setPage(1);
            }}
          />
          <Button icon={<DownloadOutlined />} loading={exporting} onClick={handleExport}>
            导出 CSV
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={items}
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
        columns={[
          { title: '仓库', dataIndex: 'warehouseName' },
          { title: '库区', dataIndex: 'zoneName' },
          { title: '库位', dataIndex: 'locationCode', render: (v) => <Tag>{v}</Tag> },
          { title: 'SKU 编码', dataIndex: 'skuCode' },
          { title: '商品名称', dataIndex: 'skuName' },
          { title: '批次号', dataIndex: 'batchNo', render: (v) => v || '-' },
          {
            title: '质量状态',
            dataIndex: 'qualityStatus',
            render: (v: string) => {
              const m = QUALITY_STATUS_META[v] ?? { label: v, color: 'default' };
              return <Tag color={m.color}>{m.label}</Tag>;
            },
          },
          { title: '在库实物', dataIndex: 'onHandQty', render: (v) => fmtQty(v) },
          {
            title: '锁定数量',
            dataIndex: 'lockedQty',
            render: (v) => (Number(v) > 0 ? <Tag color="orange">{fmtQty(v)}</Tag> : '0'),
          },
          {
            title: '可用库存',
            dataIndex: 'availableQty',
            render: (v) => <strong style={{ color: '#389e0d' }}>{fmtQty(v)}</strong>,
          },
          { title: '单位', dataIndex: 'unit' },
          {
            title: '操作',
            render: (_, r) => (
              <Space>
                <Button
                  type="link"
                  size="small"
                  icon={<SwapOutlined />}
                  disabled={Number(r.availableQty) <= 0}
                  onClick={() => {
                    setMoveTarget(r);
                    form.setFieldsValue({ qty: Number(r.availableQty) });
                  }}
                >
                  移库
                </Button>
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={moveTarget ? `移库：${moveTarget.skuCode} (${moveTarget.locationCode})` : '移库'}
        open={!!moveTarget}
        onCancel={() => setMoveTarget(null)}
        onOk={() => form.submit()}
        confirmLoading={moveMutation.isPending}
      >
        <Form form={form} layout="vertical" onFinish={(v: any) => moveMutation.mutate(v)}>
          <Form.Item name="targetLocationId" label="目标库位" rules={[{ required: true }]}>
            <Select
              options={locations
                .filter((l) => l.warehouseId === moveTarget?.warehouseId && l.id !== moveTarget?.locationId)
                .map((l) => ({ value: l.id, label: `${l.code} (${l.zoneName})` }))}
            />
          </Form.Item>
          <Form.Item
            name="qty"
            label={`移库数量（最大可用 ${fmtQty(moveTarget?.availableQty)}）`}
            rules={[{ required: true }]}
          >
            <InputNumber
              min={0.0001}
              max={moveTarget ? Number(moveTarget.availableQty) : undefined}
              style={{ width: '100%' }}
            />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
