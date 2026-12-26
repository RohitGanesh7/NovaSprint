import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { projectsAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import ProjectCreateModal from './ProjectCreateModal';
import ProjectEditModal from './ProjectEditModal';
import ProjectDocumentsModal from './ProjectDocumentsModal';
import AIAnalysisModal from './AIAnalysisModal';
import usePlan from '../../components/billing/usePlan';
import { LockedButton } from '../../components/billing/Locked';
import ProjectOverviewModal from './ProjectOverviewModal';
import {
  Plus,
  Calendar,
  FolderGit2,
  Circle,
  Sparkles,
  Clock,
  Edit,
  Trash2,
  X,
  AlertTriangle,
  Loader2,
  Eye,
  Bot,
} from 'lucide-react';
import toast from 'react-hot-toast';

const Projects = () => {
  const { user } = useAuth();
  const location = useLocation();

  const canEditProject =
    user?.role === 'COMPANY_ADMIN' ||
    user?.role === 'product_owner' ||
    user?.role === 'scrum_master' ||
    user?.role === 'PROJECT_MANAGER';

  const canDeleteProject =
    user?.role === 'COMPANY_ADMIN' ||
    user?.role === 'product_owner' ||
    user?.role === 'PROJECT_MANAGER';

  const isAdmin = canEditProject || canDeleteProject;
  
  const [deleteModal, setDeleteModal] = useState({ show: false, project: null });
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [pageSize] = useState(10);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const { info, has } = usePlan();
  const full = !has('projects') && projects.length >= (info?.free_projects ?? 2);
  const [docsModal, setDocsModal] = useState({ show: false, project: null });
  const [aiModal, setAiModal] = useState({ show: false, project: null });
  const [overviewModal, setOverviewModal] = useState({ show: false, project: null });
  const [editModal, setEditModal] = useState({ show: false, project: null });
  const [deletingProject, setDeletingProject] = useState(false);

  const fetchProjects = async (initial = false) => {
    try {
      if (initial) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const res = await projectsAPI.getAll({
        skip: initial ? 0 : projects.length,
        limit: pageSize,
      });

      const newProjects = res.data || [];

      if (initial) {
        setProjects(newProjects);
      } else {
        setProjects((prev) => [...prev, ...newProjects]);
      }

      setHasMore(newProjects.length === pageSize);
    } catch (error) {
      console.error('Error fetching projects:', error);
      toast.error('Failed to load projects');
    } finally {
      if (initial) {
        setLoading(false);
      } else {
        setLoadingMore(false);
      }
    }
  };

  useEffect(() => {
    fetchProjects(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (location.state?.openCreate) {
      setShowCreateModal(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const getStatusStyles = (status) => {
    switch (status) {
      case 'completed':
        return {
          badge: 'bg-emerald-500 text-white shadow-lg',
          glow: 'bg-emerald-500/20',
        };
      case 'on_hold':
        return {
          badge: 'bg-amber-500 text-white shadow-lg',
          glow: 'bg-amber-500/20',
        };
      case 'in_progress':
      case 'active':
        return {
          badge: 'bg-brand-600 text-white shadow-lg',
          glow: 'bg-brand-600/20',
        };
      default:
        return {
          badge: 'bg-slate-500 text-white shadow-lg',
          glow: 'bg-slate-500/20',
        };
    }
  };

  const handleEdit = (project, e) => {
    e.stopPropagation();
    setEditModal({ show: true, project });
  };

  const handleRunClick = (project, e) => {
    e.stopPropagation();
    setAiModal({ show: true, project });
  };

  const handleViewDocsClick = (project, e) => {
    e.stopPropagation();
    setDocsModal({ show: true, project });
  };

  const handleOverviewClick = (project, e) => {
    e.stopPropagation();
    setOverviewModal({ show: true, project });
  };

  const handleDeleteClick = (project, e) => {
    e.stopPropagation();
    setDeletingProject(false);
    setDeleteModal({ show: true, project });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModal.project || deletingProject) return;

    setDeletingProject(true);
    try {
      await projectsAPI.delete(deleteModal.project.id);
      toast.success('Project deleted successfully!');
      setProjects(projects.filter(p => p.id !== deleteModal.project.id));
      setDeleteModal({ show: false, project: null });
    } catch (error) {
      console.error('Error deleting project:', error);
      toast.error('Failed to delete project');
    } finally {
      setDeletingProject(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-96">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-slate-200"></div>
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-t-brand-600 absolute top-0 left-0"></div>
        </div>
        <p className="mt-4 text-slate-600 font-medium">Loading projects...</p>
      </div>
    );
  }

  const activeProjects = projects.filter(p => p.status === 'active' || p.status === 'in_progress');
  const completedProjects = projects.filter(p => p.status === 'completed');
  const onHoldProjects = projects.filter(p => p.status === 'on_hold');

  return (
    <div className="space-y-5 pb-8 max-w-7xl mx-auto">
      {/* Enhanced Header */}
      <div className="relative">
        
        <div className="relative">
          {/* Line 1: Main Title and Stats */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">Projects</h1>

              {/* Stats Overview Inline */}
              {projects.length > 0 && (
                <div className="flex items-center gap-2 ml-2">
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-white rounded-lg border border-red-100 shadow-sm">
                    <Clock className="h-3 w-3 text-brand-600" />
                    <span className="text-xs font-bold text-slate-900">{activeProjects.length}</span>
                    <span className="text-[11px] text-slate-400 font-bold uppercase">Active</span>
                  </div>
                  
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-white rounded-lg border border-emerald-100 shadow-sm">
                    <Circle className="h-3 w-3 text-emerald-500 fill-emerald-500" />
                    <span className="text-xs font-bold text-slate-900">{completedProjects.length}</span>
                    <span className="text-[11px] text-slate-400 font-bold uppercase">Done</span>
                  </div>
                  
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-white rounded-lg border border-amber-100 shadow-sm">
                    <Circle className="h-3 w-3 text-amber-500 fill-amber-500" />
                    <span className="text-xs font-bold text-slate-900">{onHoldProjects.length}</span>
                    <span className="text-[11px] text-slate-400 font-bold uppercase">Hold</span>
                  </div>
                </div>
              )}
            </div>

            {isAdmin && full && <LockedButton plan="Basic" canManage={info?.can_manage}>More projects</LockedButton>}
            {isAdmin && !full && (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-black rounded-lg shadow-md transition-all"
              >
                <Plus className="h-3.5 w-3.5" /> New Project
              </button>
            )}
          </div>

          {/* Line 2: Subtitle/Description */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-tight">
              Manage and track your active project lifecycle
            </p>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 font-bold">
              <Sparkles className="h-3 w-3 text-red-400" />
              Total: {projects.length}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      {projects.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 py-16 text-center shadow-sm">
          <div className="inline-flex p-4 bg-slate-50 rounded-2xl mb-4">
            <FolderGit2 className="h-12 w-12 text-slate-400" />
          </div>
          <p className="text-xl font-semibold text-slate-700 mb-2">No projects found</p>
          <p className="text-slate-500 mb-6">
            {isAdmin 
              ? 'Get started by creating your first project' 
              : 'No projects available at the moment'}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-sm transition-all"
            >
              <Plus className="h-5 w-5" />
              Create your first project
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => {
            const styles = getStatusStyles(project.status);
            return (
              <div
                key={project.id}
                className="group relative bg-white rounded-2xl shadow-sm hover:shadow border border-slate-200 p-5 flex flex-col justify-between transition-all duration-200 overflow-hidden"
              >
                {/* Animated glow effect */}
                <div className={`absolute inset-0 ${styles.glow} opacity-0 group-hover:opacity-10 transition-opacity duration-300 pointer-events-none`}></div>
                
                <div className="relative">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div>
                        <h2 className="text-base font-bold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-1">
                          {project.title || project.name}
                        </h2>
                        <p className="text-[11px] text-slate-500 font-medium">
                          {project.client || 'Internal project'}
                        </p>
                      </div>
                    </div>

                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wide mb-3 ${styles.badge}`}
                  >
                    <Circle className="h-2 w-2 fill-current" />
                    {project.status === 'in_progress' ? 'Active' : project.status.replace('_', ' ')}
                  </span>

                  <p className="text-sm text-slate-600 leading-relaxed mb-4 line-clamp-2">
                    {project.description || 'No description provided for this project.'}
                  </p>

                  <div className="flex items-center justify-between pt-4 border-t-2 border-slate-100">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <div className="p-1.5 bg-slate-100 rounded-lg">
                        <Calendar className="h-4 w-4 text-slate-400" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-700">
                          {project.start_date ? new Date(project.start_date).toLocaleDateString() : '—'}
                        </p>
                        <p className="text-[11px] text-slate-400">Start date</p>
                      </div>
                    </div>
                    <div className="text-slate-300 font-bold">→</div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <div className="p-1.5 bg-slate-100 rounded-lg">
                        <Calendar className="h-4 w-4 text-slate-400" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-700">
                          {project.end_date ? new Date(project.end_date).toLocaleDateString() : '—'}
                        </p>
                        <p className="text-[11px] text-slate-400">End date</p>
                      </div>
                    </div>
                  </div>
                    <div className="mt-3 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => handleOverviewClick(project, e)}
                        className="p-2 bg-white hover:bg-slate-50 rounded-lg border border-slate-200 hover:border-slate-300 transition-all shadow-sm"
                        title="View project overview"
                      >
                        <Eye className="h-4 w-4 text-slate-600" />
                      </button>
                      {!has('ai') ? <LockedButton plan="Premium" canManage={info?.can_manage}>AI Run</LockedButton> : (
                      <button
                        type="button"
                        onClick={(e) => handleRunClick(project, e)}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-brand-600 hover:bg-brand-700 rounded-lg shadow-sm transition-all"
                        title="Run AI analysis on this project"
                      >
                        <Bot className="h-3 w-3 text-white" />
                        <span className="text-[11px] font-black text-white uppercase tracking-wide">AI Run</span>
                      </button>
                      )}
                      {(canEditProject || canDeleteProject) && (
                        <div className="ml-auto flex items-center gap-1">
                          {canEditProject && (
                          <button
                            onClick={(e) => handleEdit(project, e)}
                            className="p-2 bg-white hover:bg-red-50 rounded-lg border border-slate-200 hover:border-brand-600/40 transition-all shadow-sm"
                            title="Edit project"
                          >
                            <Edit className="h-4 w-4 text-brand-600" />
                          </button>
                          )}
                          {canDeleteProject && (
                          <button
                            onClick={(e) => handleDeleteClick(project, e)}
                            className="p-2 bg-white hover:bg-red-50 rounded-lg border border-slate-200 hover:border-red-300 transition-all shadow-sm"
                            title="Delete project"
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </button>
                          )}
                        </div>
                      )}
                    </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      
      {projects.length > 0 && hasMore && (
        <div className="flex justify-center mt-4">
          <button
            onClick={() => fetchProjects(false)}
            disabled={loadingMore}
            className="px-6 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold hover:bg-slate-100 shadow-sm disabled:opacity-60 inline-flex items-center gap-2"
          >
            {loadingMore ? (
              <>
                <span className="h-4 w-4 border-2 border-slate-300 border-t-transparent rounded-full animate-spin" />
                Loading...
              </>
            ) : (
              <>See more projects</>
            )}
          </button>
        </div>
      )}

      <ProjectEditModal
        open={editModal.show}
        project={editModal.project}
        onClose={() => setEditModal({ show: false, project: null })}
        onUpdated={(updated) => {
          setProjects((prev) =>
            prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p))
          );
        }}
      />

      <ProjectCreateModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={(project) => {
          setProjects((prev) => [project, ...prev]);
        }}
      />

      <ProjectDocumentsModal
        open={docsModal.show}
        project={docsModal.project}
        onClose={() => setDocsModal({ show: false, project: null })}
      />

      <AIAnalysisModal
        open={aiModal.show}
        project={aiModal.project}
        onClose={() => setAiModal({ show: false, project: null })}
        onCreated={() => {}}
      />

      <ProjectOverviewModal
        open={overviewModal.show}
        project={overviewModal.project}
        onClose={() => setOverviewModal({ show: false, project: null })}
      />

      {/* Delete Confirmation Modal */}
      {deleteModal.show && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-[500px] shadow-2xl border border-slate-200 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-8 pb-4 border-b border-slate-100">
              <h3 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
                <div className="p-2 bg-red-100 rounded-lg">
                  <AlertTriangle className="h-6 w-6 text-red-600" />
                </div>
                Delete Project
              </h3>
              <button
                type="button"
                onClick={() => !deletingProject && setDeleteModal({ show: false, project: null })}
                disabled={deletingProject}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40 disabled:pointer-events-none"
              >
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            {/* Content */}
            <div className="p-8">
              <p className="text-slate-600 mb-4">
                Are you sure you want to delete the project{' '}
                <span className="font-bold text-slate-900">
                  "{deleteModal.project?.title || deleteModal.project?.name}"
                </span>
                ?
              </p>
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <p className="text-sm text-red-800 font-medium">
                  ⚠️ This action cannot be undone. All associated data will be permanently deleted.
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-3 p-6 pt-4 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={() => !deletingProject && setDeleteModal({ show: false, project: null })}
                disabled={deletingProject}
                className="px-6 py-3 bg-white rounded-xl text-sm font-bold hover:bg-slate-100 transition-all border border-slate-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={deletingProject}
                className="px-6 py-3 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 shadow-sm transition-all inline-flex items-center justify-center gap-2 min-w-[160px] disabled:opacity-70"
              >
                {deletingProject ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    Deleting…
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4 shrink-0" />
                    Delete Project
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Projects;