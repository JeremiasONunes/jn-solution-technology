import { BrowserRouter, Route, Routes } from "react-router-dom";
import AdminApp from "./admin/AdminApp";

/**
 * Porta de entrada do painel. O roteador vive só aqui — o site institucional
 * é uma página única com âncoras e não precisa dele, então não o carrega.
 */
export default function AdminEntry() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin/*" element={<AdminApp />} />
      </Routes>
    </BrowserRouter>
  );
}
