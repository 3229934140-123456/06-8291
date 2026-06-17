import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { useEffect } from "react";
import Navbar from "@/components/Navbar";
import Home from "@/pages/Home";
import Upload from "@/pages/Upload";
import VideoPlayer from "@/pages/VideoPlayer";
import Profile from "@/pages/Profile";
import { useAuthStore } from "@/stores/authStore";

export default function App() {
  const { init, isAuthenticated, fetchMe } = useAuthStore();

  useEffect(() => {
    init();
    if (isAuthenticated) {
      fetchMe();
    }
  }, []);

  return (
    <Router>
      <div className="min-h-screen bg-vod-bg">
        <Navbar />
        <main className="pt-16">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="/video/:id" element={<VideoPlayer />} />
            <Route path="/profile" element={<Profile />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}
