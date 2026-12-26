import React, { useState, useEffect } from 'react';
import { formatRoleLabel } from '../../utils/roleDisplay';
import { User, Mail, Phone, Calendar, Award, TrendingUp, CheckSquare, Clock, Edit2, Save, X } from 'lucide-react';

const ProfilePage = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || '{}'));
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [userStats, setUserStats] = useState({
    totalTasks: 0,
    completedTasks: 0,
    inProgressTasks: 0,
    totalStoryPoints: 0,
    completedStoryPoints: 0,
    activeSprints: 0
  });
  const [recentActivity, setRecentActivity] = useState([]);

  useEffect(() => {
    fetchUserData();
  }, []);

  const fetchUserData = () => {
    const tasks = JSON.parse(localStorage.getItem('tasks') || '[]');
    const userTasks = tasks.filter(t => t.assigned_to === user.id);
    const completedTasks = userTasks.filter(t => t.status === 'done');
    const inProgressTasks = userTasks.filter(t => t.status === 'in-progress');
    
    const totalStoryPoints = userTasks.reduce((sum, t) => sum + (t.story_points || 0), 0);
    const completedStoryPoints = completedTasks.reduce((sum, t) => sum + (t.story_points || 0), 0);
    
    const sprints = JSON.parse(localStorage.getItem('sprints') || '[]');
    const activeSprints = sprints.filter(s => s.status === 'active').length;
    
    setUserStats({
      totalTasks: userTasks.length,
      completedTasks: completedTasks.length,
      inProgressTasks: inProgressTasks.length,
      totalStoryPoints,
      completedStoryPoints,
      activeSprints
    });

    // Get recent activity
    const activity = JSON.parse(localStorage.getItem('activity_log') || '[]');
    const userActivity = activity
      .filter(a => a.user_id === user.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 10);
    setRecentActivity(userActivity);
  };

  const handleEdit = () => {
    setEditForm({
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      bio: user.bio || ''
    });
    setIsEditing(true);
  };

  const handleSave = () => {
    const updatedUser = { ...user, ...editForm };
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
    
    // Update user in users list if it exists
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const updatedUsers = users.map(u => u.id === user.id ? updatedUser : u);
    localStorage.setItem('users', JSON.stringify(updatedUsers));
    
    setIsEditing(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditForm({});
  };

  const getRoleColor = (role) => {
    const colors = {
      'COMPANY_ADMIN': 'bg-purple-100 text-purple-800',
      'PROJECT_MANAGER': 'bg-blue-100 text-blue-800',
      'developer': 'bg-green-100 text-green-800',
      'tester': 'bg-orange-100 text-orange-800'
    };
    return colors[role] || colors.developer;
  };

  const completionRate = userStats.totalTasks > 0 
    ? Math.round((userStats.completedTasks / userStats.totalTasks) * 100) 
    : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-4">Profile</h1>
        <p className="text-slate-600">Manage your account and view your activity</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow">
            <div className="p-6">
              {/* Avatar */}
              <div className="flex justify-center mb-4">
                <div className="bg-brand-100 rounded-full p-6">
                  <User className="w-20 h-20 text-brand-600" />
                </div>
              </div>

              {/* User Info */}
              {!isEditing ? (
                <div className="text-center mb-6">
                  <h2 className="text-2xl font-bold text-slate-900 mb-2">{user.name}</h2>
                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${getRoleColor(user.role)}`}>
                    {formatRoleLabel(user.role, {
                      isSuperAdmin:
                        !!user.is_super_admin || user.role === "SUPER_ADMIN",
                    })}
                  </span>
                  {user.bio && (
                    <p className="text-slate-600 mt-4 text-sm">{user.bio}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-3 mb-6">
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500"
                    placeholder="Name"
                  />
                  <textarea
                    value={editForm.bio}
                    onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 resize-none"
                    placeholder="Bio"
                    rows="3"
                  />
                </div>
              )}

              {/* Contact Info */}
              <div className="space-y-3 mb-6">
                <div className="flex items-center text-sm">
                  <Mail className="w-4 h-4 mr-3 text-slate-400" />
                  {!isEditing ? (
                    <span className="text-slate-600">{user.email}</span>
                  ) : (
                    <input
                      type="email"
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      className="flex-1 px-3 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-brand-500"
                    />
                  )}
                </div>
                
                {(user.phone || isEditing) && (
                  <div className="flex items-center text-sm">
                    <Phone className="w-4 h-4 mr-3 text-slate-400" />
                    {!isEditing ? (
                      <span className="text-slate-600">{user.phone}</span>
                    ) : (
                      <input
                        type="tel"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        className="flex-1 px-3 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-brand-500"
                        placeholder="Phone number"
                      />
                    )}
                  </div>
                )}
                
                <div className="flex items-center text-sm">
                  <Calendar className="w-4 h-4 mr-3 text-slate-400" />
                  <span className="text-slate-600">
                    Joined {new Date(user.created_at || Date.now()).toLocaleDateString('en-US', {
                      month: 'long',
                      year: 'numeric'
                    })}
                  </span>
                </div>
              </div>

              {/* Edit Button */}
              {!isEditing ? (
                <button
                  onClick={handleEdit}
                  className="w-full flex items-center justify-center px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700"
                >
                  <Edit2 className="w-4 h-4 mr-2" />
                  Edit Profile
                </button>
              ) : (
                <div className="flex space-x-2">
                  <button
                    onClick={handleSave}
                    className="flex-1 flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Save
                  </button>
                  <button
                    onClick={handleCancel}
                    className="flex-1 flex items-center justify-center px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700"
                  >
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Quick Stats */}
          <div className="bg-white rounded-lg shadow p-6 mt-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center">
              <Award className="w-5 h-5 mr-2 text-brand-600" />
              Achievements
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Completion Rate</span>
                <span className="text-lg font-bold text-brand-600">{completionRate}%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2">
                <div
                  className="bg-brand-600 h-2 rounded-full"
                  style={{ width: `${completionRate}%` }}
                ></div>
              </div>
              
              <div className="pt-3 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-slate-600">Story Points</span>
                  <span className="text-sm font-semibold text-slate-900">
                    {userStats.completedStoryPoints}/{userStats.totalStoryPoints}
                  </span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2">
                  <div
                    className="bg-green-600 h-2 rounded-full"
                    style={{ 
                      width: `${userStats.totalStoryPoints > 0 
                        ? (userStats.completedStoryPoints / userStats.totalStoryPoints) * 100 
                        : 0}%` 
                    }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Statistics */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-2">
                <CheckSquare className="w-8 h-8 text-blue-600" />
              </div>
              <p className="text-3xl font-bold text-slate-900">{userStats.totalTasks}</p>
              <p className="text-sm text-slate-600">Total Tasks</p>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-2">
                <Award className="w-8 h-8 text-green-600" />
              </div>
              <p className="text-3xl font-bold text-slate-900">{userStats.completedTasks}</p>
              <p className="text-sm text-slate-600">Completed</p>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-2">
                <TrendingUp className="w-8 h-8 text-orange-600" />
              </div>
              <p className="text-3xl font-bold text-slate-900">{userStats.inProgressTasks}</p>
              <p className="text-sm text-slate-600">In Progress</p>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-2">
                <Clock className="w-8 h-8 text-purple-600" />
              </div>
              <p className="text-3xl font-bold text-slate-900">{userStats.totalStoryPoints}</p>
              <p className="text-sm text-slate-600">Story Points</p>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-2">
                <CheckSquare className="w-8 h-8 text-brand-600" />
              </div>
              <p className="text-3xl font-bold text-slate-900">{userStats.completedStoryPoints}</p>
              <p className="text-sm text-slate-600">Points Done</p>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-2">
                <TrendingUp className="w-8 h-8 text-yellow-600" />
              </div>
              <p className="text-3xl font-bold text-slate-900">{userStats.activeSprints}</p>
              <p className="text-sm text-slate-600">Active Sprints</p>
            </div>
          </div>

          {/* Performance Chart */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-brand-600" />
              Performance Overview
            </h3>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="text-sm text-slate-600 mb-2">Task Completion</p>
                <div className="relative pt-1">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold inline-block text-brand-600">
                      {userStats.completedTasks} of {userStats.totalTasks}
                    </span>
                  </div>
                  <div className="overflow-hidden h-4 text-xs flex rounded bg-brand-100">
                    <div
                      style={{ width: `${completionRate}%` }}
                      className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-brand-600 transition-all"
                    ></div>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-sm text-slate-600 mb-2">Story Points Progress</p>
                <div className="relative pt-1">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold inline-block text-green-600">
                      {userStats.completedStoryPoints} of {userStats.totalStoryPoints}
                    </span>
                  </div>
                  <div className="overflow-hidden h-4 text-xs flex rounded bg-green-100">
                    <div
                      style={{ 
                        width: `${userStats.totalStoryPoints > 0 
                          ? (userStats.completedStoryPoints / userStats.totalStoryPoints) * 100 
                          : 0}%` 
                      }}
                      className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-green-600 transition-all"
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center">
              <Clock className="w-5 h-5 mr-2 text-brand-600" />
              Recent Activity
            </h3>
            <div className="space-y-4">
              {recentActivity.length > 0 ? (
                recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-start border-b border-slate-200 pb-4 last:border-0 last:pb-0">
                    <div className="flex-shrink-0 bg-brand-100 rounded-full p-2 mr-3">
                      <CheckSquare className="w-4 h-4 text-brand-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-slate-900">{activity.description}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {new Date(activity.created_at).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-500">
                  <Clock className="w-12 h-12 mx-auto mb-3 text-slate-400" />
                  <p>No recent activity</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;