import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Input } from 'antd';
import { SnippetsOutlined } from '@ant-design/icons';
import { neonClient } from './lib/neon';

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.482h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.909c1.702-1.567 2.683-3.875 2.683-6.615Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.468-.806 5.957-2.18l-2.909-2.258c-.806.54-1.836.859-3.048.859-2.344 0-4.328-1.583-5.036-3.71H.957v2.332A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A9 9 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.346l2.582-2.58C13.463.892 11.426 0 9 0A9 9 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"
      />
    </svg>
  );
}

// Only shown when the provider cannot link an existing, unverified email.
// Email verification (unlike OTP sign-in) cannot create a new user.
function VerifyExistingEmail({ onVerified, onCancel }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  async function submit(values) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (!values.otp) {
        const address = values.email.trim();
        const result = await neonClient.auth.emailOtp.sendVerificationOtp({
          email: address,
          type: 'email-verification',
        });
        if (result.error) throw result.error;
        setEmail(address);
        setSeconds(60);
        return;
      }
      const result = await neonClient.auth.emailOtp.verifyEmail({ email, otp: values.otp.trim() });
      if (result.error) throw result.error;
      await onVerified();
    } catch (err) {
      if (err.status === 429) setError('操作太频繁，请稍后再试。');
      else if (values.otp && [400, 401].includes(err.status)) {
        setError('验证码错误或已过期，请检查最新邮件或重新发送。');
      } else {
        setError(
          values.otp ? '暂时无法验证邮箱，请稍后重试。' : '暂时无法发送验证码，请稍后重试。'
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Form layout="vertical" onFinish={submit}>
      <Form.Item
        name="email"
        label="原账号邮箱"
        rules={[{ required: true, type: 'email', message: '请输入有效的邮箱地址' }]}
      >
        <Input
          size="large"
          autoComplete="email"
          placeholder="与 Google 账号相同的邮箱"
          disabled={busy || !!email}
        />
      </Form.Item>
      {email && (
        <>
          <Form.Item
            name="otp"
            label="邮箱验证码"
            preserve={false}
            rules={[{ required: true, whitespace: true, message: '请输入邮件中的验证码' }]}
          >
            <Input
              size="large"
              autoFocus
              autoComplete="one-time-code"
              inputMode="numeric"
              placeholder="请输入邮件中的验证码"
            />
          </Form.Item>
          <div className="code-actions">
            <Button
              type="link"
              disabled={busy}
              onClick={() => {
                setEmail('');
                setError('');
              }}
            >
              更换邮箱
            </Button>
            <Button type="link" disabled={busy || seconds > 0} onClick={() => submit({ email })}>
              {seconds > 0 ? `${seconds} 秒后重新发送` : '重新发送'}
            </Button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="connection-error">
          {error}
        </p>
      )}
      <Button block size="large" type="primary" loading={busy} htmlType="submit">
        {email ? '验证邮箱' : '发送验证码'}
      </Button>
      <Button type="link" block disabled={busy} onClick={onCancel}>
        返回 Google 登录
      </Button>
    </Form>
  );
}

export default function GoogleSignIn({ sessionError, onVerified }) {
  const [callbackError, setCallbackError] = useState(() => {
    const params = new URLSearchParams(location.search);
    return params.get('error')?.toLowerCase().replace(/[ -]/g, '_') || '';
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const verify = ['account_not_linked', 'email_not_verified'].includes(callbackError);

  useEffect(() => {
    const url = new URL(location.href);
    if (!url.searchParams.has('error')) return;
    url.searchParams.delete('error');
    url.searchParams.delete('error_description');
    history.replaceState(history.state, '', url);
  }, []);

  async function signIn() {
    setBusy(true);
    setNotice('');
    setCallbackError('');
    const callbackURL = new URL(
      `${import.meta.env.BASE_URL}tools/prompt-manager.html`,
      location.origin
    ).href;
    try {
      const result = await neonClient.auth.signIn.social({
        provider: 'google',
        callbackURL,
        errorCallbackURL: callbackURL,
        requestSignUp: false,
      });
      if (result.error) throw result.error;
    } catch {
      setNotice('暂时无法打开 Google 登录，请稍后重试。');
    } finally {
      setBusy(false);
    }
  }

  let hint = notice;
  if (callbackError === 'access_denied') hint = '已取消 Google 登录。';
  else if (callbackError && !verify) hint = 'Google 登录未完成，请重新尝试。';
  else if (!hint && sessionError) hint = '无法确认登录状态，请检查网络和浏览器的 Cookie 设置。';

  return (
    <div className="auth-shell">
      <Card className="auth-card">
        <div className="auth-header">
          <span className="auth-symbol" aria-hidden="true">
            <SnippetsOutlined />
          </span>
          <h1>{verify ? '验证原账号邮箱' : '提示词管理'}</h1>
          <p>
            {verify
              ? '首次关联 Google 前，需要验证原账号的邮箱。验证后即可继续使用原有提示词。'
              : '选择原来的 Google 账号，查看云端提示词和测评模板。'}
          </p>
        </div>
        {hint && <Alert type="info" showIcon title={hint} />}
        {verify ? (
          <VerifyExistingEmail
            onCancel={() => setCallbackError('')}
            onVerified={async () => {
              await onVerified();
              setCallbackError('');
              setNotice('邮箱已验证，请继续使用同一个 Google 账号登录。');
            }}
          />
        ) : (
          <Button
            block
            className="google-signin"
            icon={<GoogleIcon />}
            loading={busy}
            onClick={signIn}
          >
            使用 Google 登录
          </Button>
        )}
      </Card>
    </div>
  );
}
