import React, { useState, useEffect } from "react";
import LoginPage from "./components/LoginPage";
import ChatPage from "./components/Chat";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Check localStorage on mount
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      setIsLoggedIn(true);
    }
  }, []);

  const handleLogin = (token) => {
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    localStorage.removeItem("token"); // clear token
    setIsLoggedIn(false);
  };

  return (
    <div className="h-screen w-screen flex items-center justify-center">
      {!isLoggedIn ? (
        <LoginPage onLogin={handleLogin} />
      ) : (
        <ChatPage onLogout={handleLogout} />
      )}
    </div>
  );
}

export default App;