import React, { useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Switch,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, fmtQty } from '../api';
import { useAuth } from '../auth';
import { LOCATION_STATUS_META, ZONE_TYPE_LABELS } from '../constants';

export const MasterPage: React.FC = () => {
  const qc = useQueryClient();
  const { can } = useAuth();
  const [whOpen, setWhOpen] = useState(false);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [skuOpen, setSkuOpen] = useState(false);

  const [whForm] = Form.useForm();
  const [zoneForm] = Form.useForm();
  const [locForm] = Form.useForm();
  const [skuForm] = Form.useForm();

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiRequest<any[]>('/master/warehouses'),
  });
  const { data: zones = [] } = useQuery({
    queryKey: ['zones'],
    queryFn: () => apiRequest<any[]>('/master/zones'),
  });
  const { data: locations = [] } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiRequest<any[]>('/master/locations'),
  });
  const { data: skus = [] } = useQuery({
    queryKey: ['skus'],
    queryFn: () => apiRequest<any[]>('/master/skus'),
  });

  const createWarehouse = useMutation({
    mutationFn: (v: any) => apiRequest('/master/warehouses', { method: 'POST', body: JSON.stringify(v) }),
    onSuccess: () => {
      message.success('仓库已创建');
      setWhOpen(false);
      whForm.resetFields();
      qc.invalidateQueries({ queryKey: ['warehouses'] });
    },
    onError: (e: Error) => message.error(e.message),
  });

  const createZone = useMutation({
    mutationFn: (v: any) => apiRequest('/master/zones', { method: 'POST', body: JSON.stringify(v) }),
    onSuccess: () => {
      message.success('库区已创建');
      setZoneOpen(false);
      zoneForm.resetFields();
      qc.invalidateQueries({ queryKey: ['zones'] });
    },
    onError: (e: Error) => message.error(e.message),
  });

  const createLocation = useMutation({
    mutationFn: (v: any) => apiRequest('/master/locations', { method: 'POST', body: JSON.stringify(v) }),
    onSuccess: () => {
      message.success('库位已创建');
      setLocOpen(false);
      locForm.resetFields();
      qc.invalidateQueries({ queryKey: ['locations'] });
    },
    onError: (e: Error) => message.error(e.message),
  });

  const createSku = useMutation({
    mutationFn: (v: any) =>
      apiRequest('/master/skus', {
        method: 'POST',
        body: JSON.stringify({ ...v, safetyStock: String(v.safetyStock ?? 0) }),
      }),
    onSuccess: () => {
      message.success('SKU 已创建');
      setSkuOpen(false);
      skuForm.resetFields();
      qc.invalidateQueries({ queryKey: ['skus'] });
    },
    onError: (e: Error) => message.error(e.message),
  });

  return (
    <Card>
      <Tabs
        items={[
          {
            key: 'skus',
            label: '商品 SKU',
            children: (
              <>
                <div style={{ marginBottom: 12 }}>
                  {can('master:manage') && (
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setSkuOpen(true)}>
                      新建 SKU
                    </Button>
                  )}
                </div>
                <Table
                  rowKey="id"
                  size="small"
                  dataSource={skus}
                  columns={[
                    { title: 'SKU 编码', dataIndex: 'skuCode' },
                    { title: '条码', dataIndex: 'barcode' },
                    { title: '商品名称', dataIndex: 'name' },
                    { title: '规格', dataIndex: 'spec' },
                    { title: '分类', dataIndex: 'category' },
                    { title: '单位', dataIndex: 'unit' },
                    {
                      title: '批次管理',
                      dataIndex: 'batchManaged',
                      render: (v: boolean) => (v ? <Tag color="blue">是</Tag> : '否'),
                    },
                    { title: '安全库存', dataIndex: 'safetyStock', render: (v) => fmtQty(v) },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'locations',
            label: '库位管理',
            children: (
              <>
                <div style={{ marginBottom: 12 }}>
                  {can('master:manage') && (
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setLocOpen(true)}>
                      新建库位
                    </Button>
                  )}
                </div>
                <Table
                  rowKey="id"
                  size="small"
                  dataSource={locations}
                  columns={[
                    { title: '库位编码', dataIndex: 'code' },
                    { title: '所属仓库', dataIndex: 'warehouseName' },
                    { title: '所属库区', dataIndex: 'zoneName' },
                    {
                      title: '库区类型',
                      dataIndex: 'zoneType',
                      render: (v: string) => ZONE_TYPE_LABELS[v] ?? v,
                    },
                    { title: '巷道/货架/层', render: (_, r) => `${r.aisle || '-'}/${r.rack || '-'}/${r.level || '-'}` },
                    {
                      title: '状态',
                      dataIndex: 'status',
                      render: (v: string) => {
                        const m = LOCATION_STATUS_META[v] ?? { label: v, color: 'default' };
                        return <Tag color={m.color}>{m.label}</Tag>;
                      },
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'zones',
            label: '库区管理',
            children: (
              <>
                <div style={{ marginBottom: 12 }}>
                  {can('master:manage') && (
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setZoneOpen(true)}>
                      新建库区
                    </Button>
                  )}
                </div>
                <Table
                  rowKey="id"
                  size="small"
                  dataSource={zones}
                  columns={[
                    { title: '库区编码', dataIndex: 'code' },
                    { title: '库区名称', dataIndex: 'name' },
                    { title: '所属仓库', dataIndex: 'warehouseName' },
                    {
                      title: '类型',
                      dataIndex: 'type',
                      render: (v: string) => <Tag>{ZONE_TYPE_LABELS[v] ?? v}</Tag>,
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'warehouses',
            label: '仓库管理',
            children: (
              <>
                <div style={{ marginBottom: 12 }}>
                  {can('master:manage') && (
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setWhOpen(true)}>
                      新建仓库
                    </Button>
                  )}
                </div>
                <Table
                  rowKey="id"
                  size="small"
                  dataSource={warehouses}
                  columns={[
                    { title: '仓库编码', dataIndex: 'code' },
                    { title: '仓库名称', dataIndex: 'name' },
                    { title: '地址', dataIndex: 'address' },
                    {
                      title: '状态',
                      dataIndex: 'status',
                      render: (v: number) => (v === 1 ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>),
                    },
                  ]}
                />
              </>
            ),
          },
        ]}
      />

      <Modal title="新建仓库" open={whOpen} onCancel={() => setWhOpen(false)} onOk={() => whForm.submit()} confirmLoading={createWarehouse.isPending}>
        <Form form={whForm} layout="vertical" onFinish={(v: any) => createWarehouse.mutate(v)}>
          <Form.Item name="code" label="仓库编码" rules={[{ required: true }]}>
            <Input placeholder="如 WH-BJ-01" />
          </Form.Item>
          <Form.Item name="name" label="仓库名称" rules={[{ required: true }]}>
            <Input placeholder="如 北京分仓" />
          </Form.Item>
          <Form.Item name="address" label="仓库地址">
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="新建库区" open={zoneOpen} onCancel={() => setZoneOpen(false)} onOk={() => zoneForm.submit()} confirmLoading={createZone.isPending}>
        <Form form={zoneForm} layout="vertical" onFinish={(v: any) => createZone.mutate(v)}>
          <Form.Item name="warehouseId" label="所属仓库" rules={[{ required: true }]}>
            <Select options={warehouses.map((w) => ({ value: w.id, label: `${w.code} - ${w.name}` }))} />
          </Form.Item>
          <Form.Item name="code" label="库区编码" rules={[{ required: true }]}>
            <Input placeholder="如 Z-STO-2" />
          </Form.Item>
          <Form.Item name="name" label="库区名称" rules={[{ required: true }]}>
            <Input placeholder="如 大件存储区" />
          </Form.Item>
          <Form.Item name="type" label="库区类型" initialValue="STORAGE">
            <Select options={Object.entries(ZONE_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v }))} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="新建库位" open={locOpen} onCancel={() => setLocOpen(false)} onOk={() => locForm.submit()} confirmLoading={createLocation.isPending}>
        <Form form={locForm} layout="vertical" onFinish={(v: any) => createLocation.mutate(v)}>
          <Form.Item name="warehouseId" label="所属仓库" rules={[{ required: true }]}>
            <Select options={warehouses.map((w) => ({ value: w.id, label: `${w.code} - ${w.name}` }))} />
          </Form.Item>
          <Form.Item name="zoneId" label="所属库区" rules={[{ required: true }]}>
            <Select options={zones.map((z) => ({ value: z.id, label: `${z.warehouseName} / ${z.name}` }))} />
          </Form.Item>
          <Form.Item name="code" label="库位编码" rules={[{ required: true }]}>
            <Input placeholder="如 B-01-01" />
          </Form.Item>
          <Form.Item name="aisle" label="巷道">
            <Input />
          </Form.Item>
          <Form.Item name="rack" label="货架">
            <Input />
          </Form.Item>
          <Form.Item name="level" label="层号">
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="新建商品 SKU" open={skuOpen} onCancel={() => setSkuOpen(false)} onOk={() => skuForm.submit()} confirmLoading={createSku.isPending}>
        <Form form={skuForm} layout="vertical" onFinish={(v: any) => createSku.mutate(v)}>
          <Form.Item name="skuCode" label="SKU 编码" rules={[{ required: true }]}>
            <Input placeholder="如 SKU-1004" />
          </Form.Item>
          <Form.Item name="barcode" label="商品条码">
            <Input />
          </Form.Item>
          <Form.Item name="name" label="商品名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="spec" label="规格">
            <Input />
          </Form.Item>
          <Form.Item name="category" label="分类">
            <Input />
          </Form.Item>
          <Form.Item name="unit" label="单位" initialValue="PCS" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="safetyStock" label="安全库存" initialValue={0}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="batchManaged" label="启用批次管理" valuePropName="checked" initialValue={false}>
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
