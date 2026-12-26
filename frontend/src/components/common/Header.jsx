import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import TopBarSearch from "./TopBarSearch";
import { formatRoleLabel } from "../../utils/roleDisplay";
import { useAuth } from '../../contexts/AuthContext';
import { notificationsAPI, notificationWS } from "../../services/api";
import toast from 'react-hot-toast';
import {
  Bell,
  X,
  Check,
  Zap,
  CheckSquare,
  Bug,
  Clock,
  MessageCircle,
  AlertCircle,
  User,
  Trash2,
  ChevronDown,
  Sparkles,
  ArrowRight,
} from "lucide-react";

// Dynamic icon mapper
const getIconComponent = (iconName) => {
  const icons = {
    CheckSquare,
    Bug,
    Clock,
    MessageCircle,
    AlertCircle,
    Check,
    Zap,
    Bell,
    User,
  };
  return icons[iconName] || Bell;
};

const Header = ({ onLogout, loggingOut }) => {
  const { user } = useAuth();
  const token = user?.access_token || localStorage.getItem("token");
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  const [showWelcomeMessage, setShowWelcomeMessage] = useState(false);
  const notificationRef = useRef(null);
  
  const NOTIFICATIONS_PER_PAGE = 10;

  // Fetch notifications from API
  useEffect(() => {
    if (user) {
      fetchNotifications(true); // true = initial load
      fetchUnreadCount();
    }
  }, [user]);

  // Show welcome message when there are unread notifications
  useEffect(() => {
    if (unreadCount > 0) {
      const timer = setTimeout(() => {
        setShowWelcomeMessage(true);
      }, 1000);

      // Auto-hide after 8 seconds
      const hideTimer = setTimeout(() => {
        setShowWelcomeMessage(false);
      }, 61000);

      return () => {
        clearTimeout(timer);
        clearTimeout(hideTimer);
      };
    }
  }, [unreadCount]);

  // Setup WebSocket connection
  useEffect(() => {
    if (user && token) {
      notificationWS.connect(
        token,
        handleNewNotification,
        handleWebSocketError
      );

      setWsConnected(true);

      return () => {
        notificationWS.disconnect();
        setWsConnected(false);
      };
    }
  }, [user, token]);

  // Close notification panel when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };

    if (showNotifications) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showNotifications]);

  // Fetch notifications from API
  const fetchNotifications = async (isInitialLoad = false) => {
    try {
      if (isInitialLoad) {
        setLoading(true);
        setPage(0);
      } else {
        setLoadingMore(true);
      }

      const skip = isInitialLoad ? 0 : (page + 1) * NOTIFICATIONS_PER_PAGE;
      
      const response = await notificationsAPI.getAll({ 
        skip, 
        limit: NOTIFICATIONS_PER_PAGE 
      });

      const newNotifications = response.data;

      if (isInitialLoad) {
        setNotifications(newNotifications);
        setPage(0);
      } else {
        setNotifications(prev => [...prev, ...newNotifications]);
        setPage(prev => prev + 1);
      }

      // Check if there are more notifications to load
      setHasMore(newNotifications.length === NOTIFICATIONS_PER_PAGE);

    } catch (error) {
      console.error('Error fetching notifications:', error);
      toast.error('Failed to load notifications');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Fetch unread count
  const fetchUnreadCount = async () => {
    try {
      const response = await notificationsAPI.getUnreadCount();
      setUnreadCount(response.data.unread_count);
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  };

  // Handle new notification from WebSocket
  const handleNewNotification = (notification) => {
    console.log('New notification received:', notification);
    
    // Add to notifications list at the top
    setNotifications(prev => [notification, ...prev]);
    
    // Update unread count
    if (!notification.read) {
      setUnreadCount(prev => prev + 1);
    }
    
    // Show toast notification
    toast.success(notification.title, {
      description: notification.message,
      duration: 4000,
    });
  };

  // Handle WebSocket errors
  const handleWebSocketError = (error) => {
    console.error('WebSocket error:', error);
    setWsConnected(false);
  };

  const handleMarkAsRead = async (id) => {
    try {
      await notificationsAPI.markAsRead(id);
      setNotifications(notifications.map(n => 
        n.id === id ? { ...n, read: true } : n
      ));
      setUnreadCount(prev => Math.max(0, prev - 1));
      toast.success('Marked as read');
    } catch (error) {
      console.error('Error marking as read:', error);
      toast.error('Failed to mark as read');
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationsAPI.markAllAsRead();
      setNotifications(notifications.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read');
    } catch (error) {
      console.error('Error marking all as read:', error);
      toast.error('Failed to mark all as read');
    }
  };

  const handleDeleteNotification = async (id) => {
    try {
      await notificationsAPI.delete(id);
      const notification = notifications.find(n => n.id === id);
      setNotifications(notifications.filter(n => n.id !== id));
      if (!notification.read) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
      toast.success('Notification deleted');
    } catch (error) {
      console.error('Error deleting notification:', error);
      toast.error('Failed to delete notification');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Are you sure you want to delete all notifications? This action cannot be undone.')) {
      return;
    }

    try {
      // Delete all notifications one by one
      const deletePromises = notifications.map(n => 
        notificationsAPI.delete(n.id)
      );
      
      await Promise.all(deletePromises);
      
      setNotifications([]);
      setUnreadCount(0);
      setPage(0);
      setHasMore(false);
      
      toast.success('All notifications cleared');
    } catch (error) {
      console.error('Error clearing all notifications:', error);
      toast.error('Failed to clear all notifications');
    }
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore) {
      fetchNotifications(false);
    }
  };

  const getIconColorClass = (color) => {
    const colors = {
      blue: "bg-blue-100 text-blue-600",
      red: "bg-red-100 text-red-600",
      amber: "bg-amber-100 text-amber-600",
      green: "bg-green-100 text-green-600",
      orange: "bg-orange-100 text-orange-600",
      purple: "bg-purple-100 text-purple-600",
      slate: "bg-slate-100 text-slate-600",
    };
    return colors[color] || "bg-slate-100 text-slate-600";
  };

  const [showUserMenu, setShowUserMenu] = useState(false);
  const initial = user?.name?.charAt(0).toUpperCase() || "U";
  const roleName = formatRoleLabel(user?.role, {
    isSuperAdmin: !!user?.is_super_admin || user?.role === "SUPER_ADMIN",
  });

  return (
    <div className="sticky top-0 z-50 bg-white border-b border-slate-200">
      <div className="relative overflow-visible">
        <div className="relative px-6 h-14 flex items-center">
          <div className="flex w-full justify-between items-center gap-4">
            {user?.is_super_admin || user?.role === "SUPER_ADMIN" ? <div /> : <TopBarSearch />}

            {/* Right side: Notifications + User Info */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Notification Bell */}
              <div className="relative z-50" ref={notificationRef}>
                <button
                  onClick={() => {
                    setShowNotifications(!showNotifications);
                    setShowWelcomeMessage(false);
                  }}
                  className="relative p-2 rounded-full hover:bg-slate-100"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4 text-slate-700" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[1rem] h-4 px-0.5 bg-brand-600 rounded-full flex items-center justify-center text-white text-[11px] font-bold ">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {/* Notification Dropdown */}
                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden max-h-[min(520px,70vh)] flex flex-col z-[100]">
                    {/* Header */}
                    <div className="p-4 border-b border-slate-200 bg-slate-50">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-lg font-bold text-slate-900">Notifications</h3>
                        <button
                          onClick={() => setShowNotifications(false)}
                          className="p-1 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <X className="h-4 w-4 text-slate-400" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                          <button
                            onClick={handleMarkAllAsRead}
                            className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
                          >
                            Mark all as read
                          </button>
                        )}
                        {notifications.length > 0 && (
                          <>
                            {unreadCount > 0 && <span className="text-slate-300">•</span>}
                            <button
                              onClick={handleClearAll}
                              className="text-xs font-semibold text-red-600 hover:text-red-700 transition-colors flex items-center gap-1"
                            >
                              <Trash2 className="h-3 w-3" />
                              Clear all
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Notification List */}
                    <div className="overflow-y-auto flex-1" style={{ scrollbarWidth: 'thin' }}>
                      {loading ? (
                        <div className="p-8 text-center">
                          <div className="animate-spin rounded-full h-8 w-8 border-2 border-slate-200 border-t-brand-600 mx-auto"></div>
                          <p className="text-xs text-slate-400 mt-2">Loading...</p>
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="p-8 text-center">
                          <Bell className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                          <p className="text-slate-500 font-medium">No notifications</p>
                          <p className="text-xs text-slate-400 mt-1">You're all caught up!</p>
                        </div>
                      ) : (
                        <>
                          <div className="divide-y divide-slate-100">
                            {notifications.map((notification) => {
                              const IconComponent = getIconComponent(notification.icon);
                              
                              return (
                                <div
                                  key={notification.id}
                                  className={`p-4 hover:bg-slate-50 transition-colors ${
                                    !notification.read ? 'bg-blue-50/30' : ''
                                  }`}
                                >
                                  <div className="flex gap-3">
                                    <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${getIconColorClass(notification.color)}`}>
                                      <IconComponent className="h-5 w-5" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex-1">
                                          <p className="text-sm font-bold text-slate-900 mb-1">
                                            {notification.title}
                                          </p>
                                          <p className="text-xs text-slate-600 leading-relaxed">
                                            {notification.message}
                                          </p>
                                          <p className="text-xs text-slate-400 mt-2">
                                            {notification.timestamp}
                                          </p>
                                        </div>
                                        <div className="flex gap-1">
                                          {!notification.read && (
                                            <button
                                              onClick={() => handleMarkAsRead(notification.id)}
                                              className="p-1 hover:bg-green-100 rounded transition-colors"
                                              title="Mark as read"
                                            >
                                              <Check className="h-4 w-4 text-green-600" />
                                            </button>
                                          )}
                                          <button
                                            onClick={() => handleDeleteNotification(notification.id)}
                                            className="p-1 hover:bg-red-100 rounded transition-colors"
                                            title="Delete"
                                          >
                                            <X className="h-4 w-4 text-red-600" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Load More Button */}
                          {hasMore && (
                            <div className="p-3 border-t border-slate-200 bg-slate-50">
                              <button
                                onClick={handleLoadMore}
                                disabled={loadingMore}
                                className="w-full py-2 px-4 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {loadingMore ? (
                                  <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-300 border-t-brand-600"></div>
                                    <span>Loading...</span>
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="h-4 w-4" />
                                    <span>Load more</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowUserMenu((open) => !open)}
                  aria-label="Account menu"
                  className="h-8 w-8 rounded-full bg-brand-600 text-white text-sm font-bold flex items-center justify-center"
                >
                  {initial}
                </button>
                {showUserMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                    <div className="absolute right-0 top-10 z-50 w-56 rounded border border-slate-200 bg-white py-1 shadow-xl">
                      <div className="px-3 py-2 border-b border-slate-200">
                        <p className="text-sm font-bold text-slate-900 truncate">{user?.name}</p>
                        <p className="text-xs text-slate-500 truncate">{roleName}</p>
                      </div>
                      <Link to="/profile" onClick={() => setShowUserMenu(false)} className="block px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                        Profile
                      </Link>
                      <button type="button" onClick={onLogout} disabled={loggingOut} className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100">
                        {loggingOut ? "Logging out…" : "Log out"}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add custom animations to your global CSS or Tailwind config */}
      <style jsx>{`
        @keyframes slide-down {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes ring {
          0%, 100% {
            transform: rotate(0deg);
          }
          10%, 30% {
            transform: rotate(-10deg);
          }
          20%, 40% {
            transform: rotate(10deg);
          }
        }

        .animate-slide-down {
          animation: slide-down 0.5s ease-out;
        }

        .animate-ring {
          animation: ring 0.5s ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default Header;