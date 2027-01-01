import { Link } from "react-router-dom";
import { AuthForm } from "../components/AuthForm";
import { useAuth } from "../context/AuthContext";

export function Login() {
  const { login } = useAuth();
  return (
    <AuthForm action="Log in" busyLabel="Logging in" onSubmit={login}>
      New here?{" "}
      <Link to="/register" className="font-bold text-blue-dark underline underline-offset-4">
        Create an account
      </Link>
    </AuthForm>
  );
}
