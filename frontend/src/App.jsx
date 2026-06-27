import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Problem from "./pages/Problem";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Submissions from "./pages/Submissions";
import "./index.css";

function PrivateRoute({ children }) {
  return localStorage.getItem("token") ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: "#1c2128", color: "#e6edf3", border: "1px solid #30363d" },
          success: { iconTheme: { primary: "#3fb950", secondary: "#0d1117" } },
          error:   { iconTheme: { primary: "#f85149", secondary: "#0d1117" } },
        }}
      />
      <Navbar />
      <Routes>
        <Route path="/"              element={<Home />} />
        <Route path="/problems/:id"  element={<Problem />} />
        <Route path="/login"         element={<Login />} />
        <Route path="/register"      element={<Register />} />
        <Route path="/submissions"   element={<PrivateRoute><Submissions /></PrivateRoute>} />
        <Route path="*"              element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
