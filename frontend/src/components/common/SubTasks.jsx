import React, { useState, useEffect } from 'react';
import { CheckSquare, Plus, Edit2, Trash2, Clock, User, Save, X, Target } from 'lucide-react';
import { authAPI, subtasksAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { canTenantUserDelete, canManageSubtasksForParentLane } from '../../utils/permissions';
import toast from 'react-hot-toast';

const SubTasks = ({ parentTaskId, onUpdate, parentLaneRole = null }) => {
  const [subTasks, setSubTasks] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    estimated_hours: '',
    assigned_to: ''
  });
  const [users, setUsers] = useState([]);
  const { user } = useAuth();
  const canManageSubtasks = canManageSubtasksForParentLane(user, parentLaneRole);

  useEffect(() => {
    fetchSubTasks();
    fetchUsers();
  }, [parentTaskId]);

  const fetchSubTasks = async () => {
    if (!parentTaskId) {
      setSubTasks([]);
      return;
    }
    try {
      const res = await subtasksAPI.getByTask(parentTaskId);
      console.log('Fetched subtasks:', res.data);
      setSubTasks(res.data || []);
    } catch (err) {
      console.error('Error fetching subtasks:', err);
      setSubTasks([]);
    }
  };

  const fetchUsers = async () => {
    try {
      const allUsers = await authAPI.getUsers();
      console.log('Fetched users:', allUsers.data);
      setUsers(allUsers.data);
    } catch (err) {
      console.error('Error fetching users:', err);
      setUsers([]);
    }
  };

  const handleAddSubTask = async () => {
    if (!canManageSubtasks) return;
    if (!formData.title.trim()) return;
    try {
      const res = await subtasksAPI.create({
        parent_task_id: Number(parentTaskId),
        title: formData.title,
        description: formData.description || '',
        estimated_hours: formData.estimated_hours
          ? parseFloat(formData.estimated_hours)
          : null,
        assigned_to: formData.assigned_to ? Number(formData.assigned_to) : null,
      });
      setSubTasks((prev) => [...prev, res.data]);
      resetForm();
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error('Error creating subtask:', err);
      toast.error(err?.response?.data?.detail || 'Failed to create sub-task');
    }
  };

  const handleEditSubTask = (subTaskId) => {
    if (!canManageSubtasks) return;
    const subTask = subTasks.find((st) => st.id === subTaskId);
    if (subTask) {
      setFormData({
        title: subTask.title,
        description: subTask.description || '',
        estimated_hours: subTask.estimated_hours || '',
        assigned_to: subTask.assigned_to || ''
      });
      setEditingId(subTaskId);
      setShowAddForm(true);
    }
  };

  const handleUpdateSubTask = async () => {
    if (!canManageSubtasks) return;
    if (!formData.title.trim()) return;
    try {
      await subtasksAPI.update(editingId, {
        title: formData.title,
        description: formData.description || '',
        estimated_hours: formData.estimated_hours
          ? parseFloat(formData.estimated_hours)
          : null,
        assigned_to: formData.assigned_to ? Number(formData.assigned_to) : null,
      });
      await fetchSubTasks();
      resetForm();
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error('Error updating subtask:', err);
      toast.error(err?.response?.data?.detail || 'Failed to update sub-task');
    }
  };

  const handleDeleteSubTask = async (subTaskId) => {
    if (!window.confirm('Are you sure you want to delete this sub-task?')) return;
    try {
      await subtasksAPI.delete(subTaskId);
      setSubTasks((prev) => prev.filter((st) => st.id !== subTaskId));
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error('Error deleting subtask:', err);
      toast.error(err?.response?.data?.detail || 'Failed to delete sub-task');
    }
  };

  const canToggleComplete = (st) =>
    canManageSubtasks ||
    user?.id === st.assigned_to ||
    user?.id === st.parent_assigned_to;

  const handleToggleComplete = async (subTaskId) => {
    const current = subTasks.find((st) => st.id === subTaskId);
    if (!current || !canToggleComplete(current)) return;
    try {
      await subtasksAPI.update(subTaskId, { completed: !current.completed });
      setSubTasks((prev) =>
        prev.map((st) =>
          st.id === subTaskId ? { ...st, completed: !st.completed } : st
        )
      );
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error('Error toggling subtask:', err);
      toast.error(err?.response?.data?.detail || 'Could not update sub-task');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      estimated_hours: '',
      assigned_to: ''
    });
    setShowAddForm(false);
    setEditingId(null);
  };

  const completedCount = subTasks.filter((st) => st.completed).length;
  const totalCount = subTasks.length;
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-bold text-slate-900">
          Sub-tasks
          {totalCount > 0 && <span className="ml-2 font-normal text-slate-500">{completedCount} of {totalCount} completed</span>}
        </h2>
        {canManageSubtasks && (
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-sm font-medium bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <Plus className="w-4 h-4" />
            Add Sub-task
          </button>
        )}
      </div>

      {/* Enhanced Progress Bar */}
      {totalCount > 0 && (
        <div className="mb-3">
          <div className="relative w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <div
              className="absolute top-0 left-0 h-full bg-emerald-500 rounded-full transition-all duration-500 ease-out shadow-lg"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute inset-0 bg-white/20"></div>
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Add/Edit Form */}
      {showAddForm && canManageSubtasks && (
        <div className="mb-4 p-4 bg-white border border-slate-200 rounded">
          <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
            <div className="w-1 h-6 bg-brand-600 rounded-full"></div>
            {editingId ? 'Edit Sub-task' : 'New Sub-task'}
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-600 focus:border-brand-600 transition-all"
                placeholder="Enter sub-task title"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-600 focus:border-brand-600 resize-none transition-all"
                placeholder="Add details about this sub-task"
                rows="3"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-400" />
                  Estimated Hours
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={formData.estimated_hours}
                  onChange={(e) =>
                    setFormData({ ...formData, estimated_hours: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-600 focus:border-brand-600 transition-all"
                  placeholder="0"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                  <User className="w-4 h-4 text-slate-400" />
                  Assign To
                </label>
                <select
                  value={formData.assigned_to}
                  onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-600 focus:border-brand-600 transition-all"
                >
                  <option value="">Unassigned</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={resetForm}
                className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-50 font-medium transition-all"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                onClick={editingId ? handleUpdateSubTask : handleAddSubTask}
                className="flex items-center gap-2 px-5 py-2.5 bg-brand-600 text-white rounded-xl hover:bg-brand-700 shadow-sm font-medium transition-all"
              >
                <Save className="w-4 h-4" />
                {editingId ? 'Update' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Sub-tasks List */}
      <div className="space-y-1">
        {subTasks.length > 0 ? (
          subTasks.map((subTask) => (
            <div
              key={subTask.id}
              className={`group relative p-3 border rounded transition-all duration-200 ${
                subTask.completed
                  ? 'bg-slate-50 border-slate-200'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start gap-4">
                {/* Enhanced Checkbox */}
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={subTask.completed}
                    disabled={!canToggleComplete(subTask)}
                    onChange={() => handleToggleComplete(subTask.id)}
                    title={
                      canToggleComplete(subTask)
                        ? 'Mark complete'
                        : 'Only the assignee, parent task assignee, or authorized roles can update'
                    }
                    className="w-4 h-4 text-brand-600 rounded-lg border border-slate-300 cursor-pointer focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  />
                  {subTask.completed && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <h4
                        className={`text-sm font-medium ${
                          subTask.completed
                            ? 'line-through text-slate-500'
                            : 'text-slate-900'
                        }`}
                      >
                        {subTask.title}
                      </h4>

                      {subTask.description && (
                        <p
                          className={`text-xs mt-0.5 mb-1 ${
                            subTask.completed ? 'text-slate-400' : 'text-slate-600'
                          }`}
                        >
                          {subTask.description}
                        </p>
                      )}

                      {/* Enhanced Meta Info */}
                      <div className="flex flex-wrap items-center gap-2">
                        {subTask.assigned_to_name && (
                          <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                            <User className="h-3.5 w-3.5" />
                            {subTask.assigned_to_name}
                          </span>
                        )}
                        {subTask.estimated_hours > 0 && (
                          <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                            <Clock className="h-3.5 w-3.5" />
                            {subTask.estimated_hours}h
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Enhanced Actions */}
                    {!subTask.completed && canManageSubtasks && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleEditSubTask(subTask.id)}
                          className="p-2 text-slate-400 hover:text-brand-600 hover:bg-red-50 rounded-lg transition-all"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {canTenantUserDelete(user) && (
                        <button
                          onClick={() => handleDeleteSubTask(subTask.id)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">
            {canManageSubtasks ? 'No sub-tasks yet' : 'Subtasks are created by the team; you can view progress here.'}
          </p>
        )}
      </div>

      {subTasks.length > 0 && (
        <p className="mt-2 text-xs text-slate-500">
          Estimated {subTasks.reduce((sum, st) => sum + (st.estimated_hours || 0), 0)}h in total
        </p>
      )}
    </div>
  );
};

export default SubTasks;