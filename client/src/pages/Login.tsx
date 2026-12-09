import { Redirect } from "wouter";

/** 本機模式冇登入：舊嘅 /login 直接返今日。 */
export default function Login() {
  return <Redirect to="/" />;
}
