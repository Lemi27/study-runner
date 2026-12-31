import { Link } from "react-router-dom";
import { AuthForm } from "../components/AuthForm";
import { useAuth } from "../context/AuthContext";

export function Register() {
  const { register } = useAuth();
  return (
    <AuthForm action="Create account" busyLabel="Creating your account" newPassword onSubmit={register}>
      Been here before?{" "}
      <Link to="/login" className="font-bold text-blue-dark underline underline-offset-4">
        Log in
      </Link>
    </AuthForm>
  );
}
