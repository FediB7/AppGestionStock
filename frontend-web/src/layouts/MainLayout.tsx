import { Outlet } from "react-router";

import Header from "./Header";
import Navbar from "./Navbar";

export default function MainLayout() {
  return (
    <div className="min-h-screen bg-page">

      <Header />

      <Navbar />

      <main className="w-full px-5 py-7 md:px-8 md:py-8">
        <Outlet />
      </main>

    </div>
  );
}