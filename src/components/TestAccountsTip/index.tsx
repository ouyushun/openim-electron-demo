import { CopyOutlined } from "@ant-design/icons";
import { App, Button, Modal, Table, Typography } from "antd";
import { FC, useState } from "react";

interface ITestAccount {
  nickname: string;
  phone: string;
  password: string;
}

const TEST_ACCOUNTS: ITestAccount[] = [
  { nickname: "test13888888888", phone: "+86 13888888888", password: "test123456" },
];

const TestAccountsTip: FC = () => {
  const [open, setOpen] = useState(true);
  const { message } = App.useApp();

  const copyAccount = async (account: ITestAccount) => {
    const text = account.password ? `${account.phone}\n${account.password}` : account.phone;
    try {
      await navigator.clipboard.writeText(text);
      message.success(
        account.password
          ? `已复制「${account.nickname}」的账号密码`
          : `已复制「${account.nickname}」的手机号（密码待补充）`,
      );
    } catch {
      message.warning("浏览器拒绝了剪贴板访问，请手动选中复制");
    }
  };

  return (
    <Modal
      open={open}
      title="测试账号"
      width={660}
      onCancel={() => setOpen(false)}
      footer={
        <Button type="primary" onClick={() => setOpen(false)}>
          知道了
        </Button>
      }
    >
      <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
        以下账号可直接登录。点击「复制」后粘贴到登录框，或手动输入手机号和密码。
      </Typography.Paragraph>
      <Table<ITestAccount>
        size="small"
        rowKey="phone"
        pagination={false}
        dataSource={TEST_ACCOUNTS}
        columns={[
          { title: "昵称", dataIndex: "nickname", width: 150 },
          { title: "手机号", dataIndex: "phone", width: 180 },
          {
            title: "密码",
            dataIndex: "password",
            render: (value: string) => <Typography.Text code>{value}</Typography.Text>,
          },
          {
            title: "操作",
            width: 100,
            render: (_, record) => (
              <Button size="small" icon={<CopyOutlined />} onClick={() => copyAccount(record)}>
                复制
              </Button>
            ),
          },
        ]}
      />
    </Modal>
  );
};

export default TestAccountsTip;
