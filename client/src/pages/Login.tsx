import { Redirect } from "wouter";

/** 本機模式無須登入，舊版 /login 路徑直接返回今日頁。 */
export default function Login() {
  return <Redirect to="/" />;
}
