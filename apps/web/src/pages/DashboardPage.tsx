import React from 'react';
import { Card, Col, Row, Statistic, Table, Tag, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { apiRequest, fmtQty } from '../api';
import { TXN_BIZ_TYPE_META } from '../constants';

interface SummaryResp {
  warehouseCount: number;
  locationCount: number;
  skuCount: number;
  totalOnHand: string;
  totalLocked: string;
  totalAvailable: string;
  pendingInboundCount: number;
  pendingOutboundCount: number;
  lowStockItems: Array<{
    skuId: number;
    skuCode: string;
    skuName: string;
    unit: string;
    safetyStock: string;
    onHandQty: string;
  }>;
  recentTxns: Array<{
    id: number;
    bizType: string;
    bizNo: string;
    skuCode: string;
    skuName: string;
    locationCode: string;
    deltaOnHand: string;
    deltaLocked: string;
    afterOnHand: string;
    remark: string;
    createdAt: string;
  }>;
}

export const DashboardPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => apiRequest<SummaryResp>('/dashboard/summary'),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card loading={isLoading}>
            <Statistic title="在库实物总量" value={fmtQty(data?.totalOnHand)} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card loading={isLoading}>
            <Statistic
              title="可用库存"
              value={fmtQty(data?.totalAvailable)}
              valueStyle={{ color: '#389e0d' }}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card loading={isLoading}>
            <Statistic
              title="待处理入库单"
              value={data?.pendingInboundCount ?? 0}
              valueStyle={{ color: '#1677ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card loading={isLoading}>
            <Statistic
              title="待处理出库单"
              value={data?.pendingOutboundCount ?? 0}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card size="small" loading={isLoading}>
            <Statistic title="仓库数" value={data?.warehouseCount ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" loading={isLoading}>
            <Statistic title="库位数" value={data?.locationCount ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" loading={isLoading}>
            <Statistic title="SKU 品种数" value={data?.skuCount ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" loading={isLoading}>
            <Statistic
              title="出库锁定总量"
              value={fmtQty(data?.totalLocked)}
              valueStyle={{ color: '#cf1322' }}
            />
          </Card>
        </Col>
      </Row>

      <Card title="低库存预警">
        <Table
          size="small"
          rowKey="skuId"
          loading={isLoading}
          pagination={false}
          dataSource={data?.lowStockItems ?? []}
          locale={{ emptyText: '当前库存充足，无预警商品' }}
          columns={[
            { title: 'SKU 编码', dataIndex: 'skuCode' },
            { title: '商品名称', dataIndex: 'skuName' },
            { title: '当前库存', dataIndex: 'onHandQty', render: (v) => <Tag color="red">{fmtQty(v)}</Tag> },
            { title: '安全库存', dataIndex: 'safetyStock', render: (v) => fmtQty(v) },
            { title: '单位', dataIndex: 'unit' },
          ]}
        />
      </Card>

      <Card title="近期库存账本流水">
        <Table
          size="small"
          rowKey="id"
          loading={isLoading}
          pagination={false}
          dataSource={data?.recentTxns ?? []}
          columns={[
            {
              title: '业务类型',
              dataIndex: 'bizType',
              render: (v: string) => {
                const meta = TXN_BIZ_TYPE_META[v] ?? { label: v, color: 'default' };
                return <Tag color={meta.color}>{meta.label}</Tag>;
              },
            },
            { title: '关联单号', dataIndex: 'bizNo' },
            { title: '库位', dataIndex: 'locationCode' },
            { title: '商品', render: (_, r) => `${r.skuCode} · ${r.skuName}` },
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
            { title: '变动后在库', dataIndex: 'afterOnHand', render: (v) => fmtQty(v) },
            {
              title: '时间',
              dataIndex: 'createdAt',
              render: (v: string) => dayjs(v).format('MM-DD HH:mm:ss'),
            },
          ]}
        />
      </Card>
    </div>
  );
};
