import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, CheckCircle, XCircle, Clock, Target, 
  AlertCircle, ThumbsUp, ThumbsDown,
  User, FolderKanban, Pencil, Trash2, Filter, Layers,
  CheckSquare, ListTodo, ChevronDown, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { epicsAPI, featuresAPI, projectsAPI, backlogsAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { validateSearch } from '../../services/searchValidation';
import { normalizeTenantRole } from '../../utils/roleDisplay';

const UserStories = () => {
  const { user, token } = useAuth();
  const [pendingStories, setPendingStories] = useState([]);
  const [completedStories, setCompletedStories] = useState([]);
  const [projects, setProjects] = useState([]);
  const [epics, setEpics] = useState([]);
  const [features, setFeatures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  
  // 🔹 Filters
  const [projectFilter, setProjectFilter] = useState('');
  const [epicFilter, setEpicFilter] = useState('');
  const [featureFilter, setFeatureFilter] = useState('');
  const [storySearch, setStorySearch] = useState('');
  
  // 🔹 pagination state
  const [pageSize] = useState(20);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [editId, setEditId] = useState(null);
  const [submittingStory, setSubmittingStory] = useState(false);
  const [deletingStoryId, setDeletingStoryId] = useState(null);
  const [approvingStoryId, setApprovingStoryId] = useState(null);
  const [rejectingStoryId, setRejectingStoryId] = useState(null);

  // 🆕 Dropdown pagination states
  const [projectsPage, setProjectsPage] = useState(0);
  const [epicsPage, setEpicsPage] = useState(0);
  const [featuresPage, setFeaturesPage] = useState(0);
  const [hasMoreProjects, setHasMoreProjects] = useState(true);
  const [hasMoreEpics, setHasMoreEpics] = useState(true);
  const [hasMoreFeatures, setHasMoreFeatures] = useState(true);
  const [loadingMoreProjects, setLoadingMoreProjects] = useState(false);
  const [loadingMoreEpics, setLoadingMoreEpics] = useState(false);
  const [loadingMoreFeatures, setLoadingMoreFeatures] = useState(false);

  // 🆕 Form dropdown pagination states
  const [formProjectsPage, setFormProjectsPage] = useState(0);
  const [formEpicsPage, setFormEpicsPage] = useState(0);
  const [formFeaturesPage, setFormFeaturesPage] = useState(0);
  const [hasMoreFormProjects, setHasMoreFormProjects] = useState(true);
  const [hasMoreFormEpics, setHasMoreFormEpics] = useState(true);
  const [hasMoreFormFeatures, setHasMoreFormFeatures] = useState(true);
  const [loadingMoreFormProjects, setLoadingMoreFormProjects] = useState(false);
  const [loadingMoreFormEpics, setLoadingMoreFormEpics] = useState(false);
  const [loadingMoreFormFeatures, setLoadingMoreFormFeatures] = useState(false);

  // 🆕 Dropdown open states
  const [isProjectDropdownOpen, setIsProjectDropdownOpen] = useState(false);
  const [isEpicDropdownOpen, setIsEpicDropdownOpen] = useState(false);
  const [isFeatureDropdownOpen, setIsFeatureDropdownOpen] = useState(false);
  const [isFormProjectDropdownOpen, setIsFormProjectDropdownOpen] = useState(false);
  const [isFormEpicDropdownOpen, setIsFormEpicDropdownOpen] = useState(false);
  const [isFormFeatureDropdownOpen, setIsFormFeatureDropdownOpen] = useState(false);

  // 🆕 Refs for dropdown containers
  const projectDropdownRef = useRef(null);
  const epicDropdownRef = useRef(null);
  const featureDropdownRef = useRef(null);
  const formProjectDropdownRef = useRef(null);
  const formEpicDropdownRef = useRef(null);
  const formFeatureDropdownRef = useRef(null);

  const [formData, setFormData] = useState({
    project_id: '',
    epic_id: '',
    feature_id: '',
    title: '',
    description: '',
    priority: 'medium',
    story_points: 0,
    acceptance_criteria: ''
  });

  const roleSlug = normalizeTenantRole(user?.role);
  const canApproveRejectStories = [
    'product_owner',
    'scrum_master',
    'PROJECT_MANAGER',
    'COMPANY_ADMIN',
  ].includes(roleSlug);
  const canCreate = ['product_owner', 'scrum_master', 'PROJECT_MANAGER'].includes(roleSlug);

  const priorityColors = {
    low: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    medium: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    high: 'bg-rose-100 text-rose-700 border-rose-200',
    critical: 'bg-red-200 text-red-900 border-red-300'
  };

  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    approved: 'bg-green-100 text-green-800 border-green-200',
    rejected: 'bg-red-100 text-red-800 border-red-200'
  };

  // 🆕 Click outside handler for dropdowns
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (projectDropdownRef.current && !projectDropdownRef.current.contains(event.target)) {
        setIsProjectDropdownOpen(false);
      }
      if (epicDropdownRef.current && !epicDropdownRef.current.contains(event.target)) {
        setIsEpicDropdownOpen(false);
      }
      if (featureDropdownRef.current && !featureDropdownRef.current.contains(event.target)) {
        setIsFeatureDropdownOpen(false);
      }
      if (formProjectDropdownRef.current && !formProjectDropdownRef.current.contains(event.target)) {
        setIsFormProjectDropdownOpen(false);
      }
      if (formEpicDropdownRef.current && !formEpicDropdownRef.current.contains(event.target)) {
        setIsFormEpicDropdownOpen(false);
      }
      if (formFeatureDropdownRef.current && !formFeatureDropdownRef.current.contains(event.target)) {
        setIsFormFeatureDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  const handleStorySearchChange = (e) => {
    const { value } = e.target;
    const result = validateSearch(value);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    setStorySearch(result.value);
  };

  useEffect(() => {
    fetchData();
  }, [filter, projectFilter, epicFilter, featureFilter]);

  const fetchData = async () => {
    try {
      setLoading(true);

      const backlogsParams = {
        skip: 0,
        limit: pageSize,
      };
      if (filter !== 'all') {
        backlogsParams.approval_status = filter;
      }
      if (projectFilter) {
        backlogsParams.project_id = projectFilter;
      }
      if (epicFilter) {
        backlogsParams.epic_id = epicFilter;
      }
      if (featureFilter) {
        backlogsParams.feature_id = featureFilter;
      }

      const requests = [
        backlogsAPI.getAll(backlogsParams),
        projectsAPI.getAll({ skip: 0, limit: 10 }),
      ];

      // Fetch epics if project is selected
      if (projectFilter) {
        requests.push(epicsAPI.getAll({ project_id: projectFilter, skip: 0, limit: 10 }));
      }

      // Fetch features based on filters
      if (projectFilter) {
        const featuresParams = { project_id: projectFilter, skip: 0, limit: 10 };
        if (epicFilter) {
          featuresParams.epic_id = epicFilter;
        }
        requests.push(featuresAPI.getAll(featuresParams));
      }

      const responses = await Promise.all(requests);
      
      const backlogData = responses[0].data || {};
      
      const pending = backlogData.pending_stories || [];
      const completed = backlogData.completed_stories || [];
      const total = backlogData.count ?? 0;

      setPendingStories(pending);
      setCompletedStories(completed);
      setTotalCount(total);
      setHasMore((pending.length + completed.length) < total);

      const projectsData = responses[1].data ?? [];
      setProjects(projectsData);
      setProjectsPage(0);
      setHasMoreProjects(projectsData.length === 10);
      
      // Set epics if fetched
      if (projectFilter && responses[2]) {
        const epicsData = responses[2].data || [];
        setEpics(epicsData);
        setEpicsPage(0);
        setHasMoreEpics(epicsData.length === 10);
      } else {
        setEpics([]);
        setEpicsPage(0);
        setHasMoreEpics(false);
      }

      // Set features if fetched
      if (projectFilter && responses[3]) {
        const featuresData = responses[3].data || [];
        setFeatures(featuresData);
        setFeaturesPage(0);
        setHasMoreFeatures(featuresData.length === 10);
      } else if (projectFilter && responses[2]) {
        setFeatures([]);
        setFeaturesPage(0);
        setHasMoreFeatures(false);
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Failed to load backlog');
    } finally {
      setLoading(false);
    }
  };

  // 🆕 Load more projects for filter dropdown
  const loadMoreProjects = async (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (loadingMoreProjects || !hasMoreProjects) return;
    
    try {
      setLoadingMoreProjects(true);
      const nextPage = projectsPage + 1;
      const res = await projectsAPI.getAll({ skip: nextPage * 10, limit: 10 });
      const newProjects = res.data || [];
      
      setProjects(prev => [...prev, ...newProjects]);
      setProjectsPage(nextPage);
      setHasMoreProjects(newProjects.length === 10);
    } catch (error) {
      console.error('Error loading more projects:', error);
      toast.error('Failed to load more projects');
    } finally {
      setLoadingMoreProjects(false);
    }
  };

  // 🆕 Load more epics for filter dropdown
  const loadMoreEpics = async (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (loadingMoreEpics || !hasMoreEpics || !projectFilter) return;
    
    try {
      setLoadingMoreEpics(true);
      const nextPage = epicsPage + 1;
      const res = await epicsAPI.getAll({ 
        project_id: projectFilter, 
        skip: nextPage * 10, 
        limit: 10 
      });
      const newEpics = res.data || [];
      
      setEpics(prev => [...prev, ...newEpics]);
      setEpicsPage(nextPage);
      setHasMoreEpics(newEpics.length === 10);
    } catch (error) {
      console.error('Error loading more epics:', error);
      toast.error('Failed to load more epics');
    } finally {
      setLoadingMoreEpics(false);
    }
  };

  // 🆕 Load more features for filter dropdown
  const loadMoreFeatures = async (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (loadingMoreFeatures || !hasMoreFeatures || !projectFilter) return;
    
    try {
      setLoadingMoreFeatures(true);
      const nextPage = featuresPage + 1;
      const featuresParams = { 
        project_id: projectFilter, 
        skip: nextPage * 10, 
        limit: 10 
      };
      if (epicFilter) {
        featuresParams.epic_id = epicFilter;
      }
      
      const res = await featuresAPI.getAll(featuresParams);
      const newFeatures = res.data || [];
      
      setFeatures(prev => [...prev, ...newFeatures]);
      setFeaturesPage(nextPage);
      setHasMoreFeatures(newFeatures.length === 10);
    } catch (error) {
      console.error('Error loading more features:', error);
      toast.error('Failed to load more features');
    } finally {
      setLoadingMoreFeatures(false);
    }
  };

  // 🆕 Load more projects for form dropdown
  const loadMoreFormProjects = async (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (loadingMoreFormProjects || !hasMoreFormProjects) return;
    
    try {
      setLoadingMoreFormProjects(true);
      const nextPage = formProjectsPage + 1;
      const res = await projectsAPI.getAll({ skip: nextPage * 10, limit: 10 });
      const newProjects = res.data || [];
      
      setProjects(prev => [...prev, ...newProjects]);
      setFormProjectsPage(nextPage);
      setHasMoreFormProjects(newProjects.length === 10);
    } catch (error) {
      console.error('Error loading more projects:', error);
    } finally {
      setLoadingMoreFormProjects(false);
    }
  };

  // 🆕 Load more epics for form dropdown
  const loadMoreFormEpics = async (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (loadingMoreFormEpics || !hasMoreFormEpics || !formData.project_id) return;
    
    try {
      setLoadingMoreFormEpics(true);
      const nextPage = formEpicsPage + 1;
      const res = await epicsAPI.getAll({ 
        project_id: formData.project_id, 
        skip: nextPage * 10, 
        limit: 10 
      });
      const newEpics = res.data || [];
      
      setEpics(prev => [...prev, ...newEpics]);
      setFormEpicsPage(nextPage);
      setHasMoreFormEpics(newEpics.length === 10);
    } catch (error) {
      console.error('Error loading more epics:', error);
    } finally {
      setLoadingMoreFormEpics(false);
    }
  };

  // 🆕 Load more features for form dropdown
  const loadMoreFormFeatures = async (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (loadingMoreFormFeatures || !hasMoreFormFeatures || !formData.project_id) return;
    
    try {
      setLoadingMoreFormFeatures(true);
      const nextPage = formFeaturesPage + 1;
      const featuresParams = { 
        project_id: formData.project_id, 
        skip: nextPage * 10, 
        limit: 10 
      };
      if (formData.epic_id) {
        featuresParams.epic_id = formData.epic_id;
      }
      
      const res = await featuresAPI.getAll(featuresParams);
      const newFeatures = res.data || [];
      
      setFeatures(prev => [...prev, ...newFeatures]);
      setFormFeaturesPage(nextPage);
      setHasMoreFormFeatures(newFeatures.length === 10);
    } catch (error) {
      console.error('Error loading more features:', error);
    } finally {
      setLoadingMoreFormFeatures(false);
    }
  };

  const loadMore = async () => {
    try {
      setLoadingMore(true);

      const currentTotal = pendingStories.length + completedStories.length;

      const params = {
        skip: currentTotal,
        limit: pageSize,
      };
      if (filter !== 'all') {
        params.approval_status = filter;
      }
      if (projectFilter) {
        params.project_id = projectFilter;
      }
      if (epicFilter) {
        params.epic_id = epicFilter;
      }
      if (featureFilter) {
        params.feature_id = featureFilter;
      }

      const res = await backlogsAPI.getAll(params);
      const data = res.data || {};
      const newPending = data.pending_stories || [];
      const newCompleted = data.completed_stories || [];
      const total = data.count ?? totalCount;

      setTotalCount(total);
      setPendingStories((prev) => [...prev, ...newPending]);
      setCompletedStories((prev) => [...prev, ...newCompleted]);
      
      const newTotal = pendingStories.length + completedStories.length + newPending.length + newCompleted.length;
      setHasMore(newTotal < total);
    } catch (error) {
      console.error('Error:', error);
      toast.error('Failed to load more');
    } finally {
      setLoadingMore(false);
    }
  };

  // Filter epics based on selected project
  const filteredEpicsForFilter = projectFilter
    ? epics.filter(e => String(e.project_id) === String(projectFilter))
    : epics;

  // Filter features based on selected project and epic
  const filteredFeaturesForFilter = (() => {
    let filtered = features;
    
    if (projectFilter) {
      filtered = filtered.filter(f => String(f.project_id) === String(projectFilter));
    }
    
    if (epicFilter) {
      filtered = filtered.filter(f => String(f.epic_id) === String(epicFilter));
    }
    
    return filtered;
  })();

  // Apply search filter to both pending and completed stories
  const searchFilteredPending = pendingStories.filter(story => {
    if (!storySearch.trim()) return true;
    const q = storySearch.toLowerCase();
    return (
      story.title?.toLowerCase().includes(q) ||
      story.description?.toLowerCase().includes(q)
    );
  });

  const searchFilteredCompleted = completedStories.filter(story => {
    if (!storySearch.trim()) return true;
    const q = storySearch.toLowerCase();
    return (
      story.title?.toLowerCase().includes(q) ||
      story.description?.toLowerCase().includes(q)
    );
  });

  // Get project name
  const getProjectName = (projectId) => {
    return projects.find(p => p.id === projectId)?.title || 'Unknown Project';
  };

  // Load Epics + Features when a Project is chosen in the form
  useEffect(() => {
    if (!formData.project_id) {
      setEpics([]); 
      setFeatures([]);
      setFormData(f => ({ ...f, epic_id: '', feature_id: '' }));
      setFormEpicsPage(0);
      setFormFeaturesPage(0);
      setHasMoreFormEpics(false);
      setHasMoreFormFeatures(false);
      return;
    }
    (async () => {
      try {
        const eRes = await epicsAPI.getAll({ project_id: formData.project_id, skip: 0, limit: 10 });
        const epicsData = eRes.data || [];
        setEpics(epicsData);
        setFormEpicsPage(0);
        setHasMoreFormEpics(epicsData.length === 10);
        
        const featuresParams = { project_id: formData.project_id, skip: 0, limit: 10 };
        if (formData.epic_id) {
          featuresParams.epic_id = formData.epic_id;
        }
        const fRes = await featuresAPI.getAll(featuresParams);
        const featuresData = fRes.data || [];
        setFeatures(featuresData);
        setFormFeaturesPage(0);
        setHasMoreFormFeatures(featuresData.length === 10);
      } catch (err) {
        console.error('Failed to load epics/features:', err);
        setEpics([]); 
        setFeatures([]);
        setFormEpicsPage(0);
        setFormFeaturesPage(0);
        setHasMoreFormEpics(false);
        setHasMoreFormFeatures(false);
      }
    })();
  }, [formData.project_id, formData.epic_id]);

  const filteredFeaturesForForm = features;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingStory) return;
    setSubmittingStory(true);
    try {
      if (editId) {
        await backlogsAPI.update(editId, {
          ...formData,
          project_id: parseInt(formData.project_id),
          epic_id: formData.epic_id ? parseInt(formData.epic_id) : null,
          feature_id: formData.feature_id ? parseInt(formData.feature_id) : null,
          story_points: parseInt(formData.story_points),
        });
        toast.success("✅ Updated!");
        setEditId(null);
      } else {
        await backlogsAPI.create({
          ...formData,
          project_id: parseInt(formData.project_id),
          epic_id: formData.epic_id ? parseInt(formData.epic_id) : null,
          feature_id: formData.feature_id ? parseInt(formData.feature_id) : null,
          story_points: parseInt(formData.story_points),
        });
        toast.success("✅ Created!");
      }

      setShowForm(false);
      setFormData({
        project_id: '',
        epic_id: '',
        feature_id: '',
        title: '',
        description: '',
        priority: 'medium',
        story_points: 0,
        acceptance_criteria: '',
      });
      fetchData();
    } catch (error) {
      toast.error('Failed to save');
    } finally {
      setSubmittingStory(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this story?")) return;
    if (deletingStoryId != null) return;

    setDeletingStoryId(id);
    try {
      await backlogsAPI.delete(id);
      toast.success("✅ Story deleted!");
      fetchData();
    } catch (error) {
      toast.error("Failed to delete");
    } finally {
      setDeletingStoryId(null);
    }
  };

  const handleEdit = (story) => {
    setSubmittingStory(false);
    setShowForm(true);
    setFormData({
      project_id: story.project_id,
      epic_id: story.epic_id,
      feature_id: story.feature_id,
      title: story.title,
      description: story.description,
      priority: story.priority,
      story_points: story.story_points,
      acceptance_criteria: story.acceptance_criteria || "",
    });
    setEditId(story.id);
  };

  const handleApprove = async (id) => {
    if (approvingStoryId != null || rejectingStoryId != null) return;
    setApprovingStoryId(id);
    try {
      await backlogsAPI.approve(id);
      toast.success('✅ Approved!');
      fetchData();
    } catch (error) {
      toast.error('Failed to approve');
    } finally {
      setApprovingStoryId(null);
    }
  };

  const handleReject = async (id) => {
    const reason = prompt('Enter rejection reason:');
    if (!reason) return;
    if (approvingStoryId != null || rejectingStoryId != null) return;

    setRejectingStoryId(id);
    try {
      await backlogsAPI.reject(id, { reason });
      toast.success('❌ Rejected');
      fetchData();
    } catch (error) {
      toast.error('Failed to reject');
    } finally {
      setRejectingStoryId(null);
    }
  };

  // 🆕 Custom Dropdown Component with "See More" inside
  const CustomDropdown = ({ 
    value, 
    onChange, 
    options, 
    placeholder, 
    disabled, 
    hasMore, 
    loadMore, 
    loading,
    isOpen,
    setIsOpen,
    dropdownRef,
    label,
    compact = false
  }) => {
    const selectedOption = options.find(opt => String(opt.id) === String(value));
    
    return (
      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          onClick={() => !disabled && setIsOpen(!isOpen)}
          disabled={disabled}
          className={`${
            compact 
              ? 'border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm min-w-[120px] max-w-[140px]'
              : 'w-full px-4 py-3 border rounded-xl'
          } focus:outline-none focus:border-brand-600 disabled:bg-slate-50 bg-white text-left flex items-center justify-between`}
        >
          <span className={`truncate ${!value ? 'text-slate-400' : 'text-slate-900'}`}>
            {selectedOption ? (selectedOption.title || selectedOption.name) : placeholder}
          </span>
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform flex-shrink-0 ml-2 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
        
        {isOpen && !disabled && (
          <div className={`absolute z-50 ${compact ? 'mt-1' : 'mt-2'} w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto`}>
            <div 
              onClick={() => {
                onChange({ target: { value: '' } });
                setIsOpen(false);
              }}
              className="px-4 py-2 hover:bg-slate-50 cursor-pointer text-slate-700"
            >
              {placeholder}
            </div>
            {options.map((option) => (
              <div
                key={option.id}
                onClick={() => {
                  onChange({ target: { value: option.id } });
                  setIsOpen(false);
                }}
                className={`px-4 py-2 hover:bg-slate-50 cursor-pointer ${
                  String(option.id) === String(value) ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700'
                }`}
              >
                {option.title || option.name}
              </div>
            ))}
            {hasMore && (
              <button
                type="button"
                onClick={loadMore}
                disabled={loading}
                className="w-full px-4 py-2 text-sm text-brand-600 hover:bg-slate-50 border-t border-slate-200 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading...
                  </>
                ) : (
                  'See more'
                )}
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  // 🆕 Render Story Card Component
  const StoryCard = ({ item, showActions = true }) => (
    <div className="p-4 bg-white border rounded-xl shadow-sm hover:shadow-md transition">
      <div className="flex justify-between items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between mb-2">
            <h4 className="text-base font-bold flex-1">{item.title}</h4>
            {item.total_tasks > 0 && (
              <span className={`ml-2 px-2 py-1 rounded text-xs font-semibold ${
                item.is_completed 
                  ? 'bg-green-100 text-green-700 border border-green-200' 
                  : 'bg-blue-100 text-blue-700 border border-blue-200'
              }`}>
                {item.completed_tasks}/{item.total_tasks} Tasks
              </span>
            )}
          </div>
          
          {/* Compact Project/Epic/Feature Info */}
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-brand-50 text-brand-700 text-xs font-medium rounded border border-brand-200">
              <FolderKanban className="w-3 h-3" />
              {getProjectName(item.project_id)}
            </span>
            {item.epic_name && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 text-purple-700 text-xs font-medium rounded border border-purple-200">
                <Layers className="w-3 h-3" />
                {item.epic_name}
              </span>
            )}
            {item.feature_name && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-pink-50 text-pink-700 text-xs font-medium rounded border border-pink-200">
                <Target className="w-3 h-3" />
                {item.feature_name}
              </span>
            )}
            <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${statusColors[item.approval_status]}`}>
              {item.approval_status}
            </span>
            <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${priorityColors[item.priority]}`}>
              {item.priority}
            </span>
            {item.story_points > 0 && (
              <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs font-semibold rounded border border-blue-200">
                {item.story_points} pts
              </span>
            )}
          </div>
          
          {item.description && (
            <p className="text-slate-600 text-sm line-clamp-2 mb-2">{item.description}</p>
          )}

          {item.rejection_reason && (
            <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-xs font-medium text-red-800">
                Rejection: {item.rejection_reason}
              </p>
            </div>
          )}

          {/* Action Buttons */}
          {showActions && ['product_owner', 'scrum_master', 'PROJECT_MANAGER', 'COMPANY_ADMIN'].includes(roleSlug) && (
            <div className="flex gap-2 mt-3">
              <button
                type="button"
                onClick={() => handleEdit(item)}
                disabled={deletingStoryId != null}
                className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-xs font-semibold hover:bg-blue-100 transition-colors border border-blue-200 inline-flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
              {['product_owner', 'PROJECT_MANAGER', 'COMPANY_ADMIN'].includes(roleSlug) && (
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                disabled={deletingStoryId != null}
                className="px-3 py-1.5 bg-rose-50 text-rose-700 rounded-lg text-xs font-semibold hover:bg-rose-100 transition-colors border border-rose-200 inline-flex items-center justify-center gap-1 min-w-[4.5rem] disabled:opacity-40 disabled:pointer-events-none"
              >
                {deletingStoryId === item.id ? (
                  <Loader2 className="w-3 h-3 animate-spin shrink-0 text-rose-600" />
                ) : (
                  <>
                    <Trash2 className="w-3 h-3 shrink-0" /> Delete
                  </>
                )}
              </button>
              )}
            </div>
          )}
        </div>

        {/* Approve/Reject Buttons */}
        {canApproveRejectStories && item.approval_status === 'pending' && (
          <div className="flex gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => handleApprove(item.id)}
              disabled={
                deletingStoryId != null ||
                approvingStoryId != null ||
                rejectingStoryId != null
              }
              className="px-3 py-1.5 min-w-[5.5rem] justify-center bg-green-500 text-white font-semibold rounded-lg hover:bg-green-600 transition text-xs inline-flex items-center gap-1 disabled:opacity-50 disabled:pointer-events-none"
            >
              {approvingStoryId === item.id ? (
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
              ) : (
                <>
                  <ThumbsUp className="w-3 h-3 shrink-0" /> Approve
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleReject(item.id)}
              disabled={
                deletingStoryId != null ||
                approvingStoryId != null ||
                rejectingStoryId != null
              }
              className="px-3 py-1.5 min-w-[5.5rem] justify-center bg-red-500 text-white font-semibold rounded-lg hover:bg-red-600 transition text-xs inline-flex items-center gap-1 disabled:opacity-50 disabled:pointer-events-none"
            >
              {rejectingStoryId === item.id ? (
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
              ) : (
                <>
                  <ThumbsDown className="w-3 h-3 shrink-0" /> Reject
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 gap-3">
        <div className="h-8 w-8 border-[3px] border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Loading user stories…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full bg-white">

      {/* ── COMPACT TOP BAR ── */}
      <div className="bg-white pb-4 flex items-center gap-3 flex-wrap sticky -top-5 z-10">
        {/* Title badge */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-7 w-7 rounded-lg bg-brand-600 flex items-center justify-center">
            <User className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-bold text-slate-900 text-base">User Stories</span>
          <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full font-medium">
            {searchFilteredPending.length + searchFilteredCompleted.length}
          </span>
        </div>

        {/* Divider */}
        <div className="h-5 w-px bg-slate-200 shrink-0" />

        {/* Status tabs */}
        <div className="flex items-center gap-1 shrink-0">
          {['all', 'pending', 'approved', 'rejected'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-md text-xs font-semibold capitalize transition ${
                filter === f
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Divider */}
        <div className="h-5 w-px bg-slate-200 shrink-0" />

        {/* Filters */}
        <div className="flex items-center gap-2 flex-1 min-w-0 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />

          {/* Project */}
          <CustomDropdown
            value={projectFilter}
            onChange={(e) => { setProjectFilter(e.target.value); setEpicFilter(''); setFeatureFilter(''); }}
            options={projects}
            placeholder="All Projects"
            hasMore={hasMoreProjects}
            loadMore={loadMoreProjects}
            loading={loadingMoreProjects}
            isOpen={isProjectDropdownOpen}
            setIsOpen={setIsProjectDropdownOpen}
            dropdownRef={projectDropdownRef}
            compact={true}
          />

          {/* Epic */}
          <CustomDropdown
            value={epicFilter}
            onChange={(e) => { setEpicFilter(e.target.value); setFeatureFilter(''); }}
            options={filteredEpicsForFilter}
            placeholder="All Epics"
            disabled={!projectFilter}
            hasMore={hasMoreEpics}
            loadMore={loadMoreEpics}
            loading={loadingMoreEpics}
            isOpen={isEpicDropdownOpen}
            setIsOpen={setIsEpicDropdownOpen}
            dropdownRef={epicDropdownRef}
            compact={true}
          />

          {/* Feature */}
          <CustomDropdown
            value={featureFilter}
            onChange={(e) => setFeatureFilter(e.target.value)}
            options={filteredFeaturesForFilter}
            placeholder="All Features"
            disabled={!projectFilter}
            hasMore={hasMoreFeatures}
            loadMore={loadMoreFeatures}
            loading={loadingMoreFeatures}
            isOpen={isFeatureDropdownOpen}
            setIsOpen={setIsFeatureDropdownOpen}
            dropdownRef={featureDropdownRef}
            compact={true}
          />

          {/* Search */}
          <div className="relative">
            <input
              className="border border-slate-200 rounded-lg pl-7 pr-3 py-1.5 text-sm focus:border-brand-600 focus:outline-none bg-slate-50 focus:bg-white transition-colors w-36"
              placeholder="Search…"
              value={storySearch}
              onChange={handleStorySearchChange}
            />
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" /></svg>
          </div>

          {(projectFilter || epicFilter || featureFilter || storySearch) && (
            <button
              onClick={() => { setProjectFilter(''); setEpicFilter(''); setFeatureFilter(''); setStorySearch(''); }}
              className="text-xs font-semibold text-slate-400 hover:text-brand-600 transition-colors px-1"
            >
              Clear
            </button>
          )}
        </div>

        {/* New Story button */}
        {canCreate && (
          <button
            onClick={() => {
              setSubmittingStory(false);
              setShowForm(true);
              setEditId(null);
              setFormData({ project_id: '', epic_id: '', feature_id: '', title: '', description: '', priority: 'medium', story_points: 0, acceptance_criteria: '' });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-lg transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" /> New Story
          </button>
        )}
      </div>

      {/* ── BODY ── */}
      <div className="p-6 flex-1">

      {/* Create/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] border border-slate-200 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-brand-600 flex items-center justify-center">
                  <FolderKanban className="w-3.5 h-3.5 text-white" />
                </div>
                <h2 className="font-bold text-slate-900 text-base">
                  {editId ? 'Edit User Story' : 'New User Story'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => !submittingStory && setShowForm(false)}
                disabled={submittingStory}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="overflow-y-auto px-5 py-4 space-y-3 flex-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Project *</label>
                  <CustomDropdown
                    value={formData.project_id}
                    onChange={(e) => setFormData({ ...formData, project_id: e.target.value })}
                    options={projects}
                    placeholder="Select Project"
                    disabled={submittingStory}
                    hasMore={hasMoreFormProjects}
                    loadMore={loadMoreFormProjects}
                    loading={loadingMoreFormProjects}
                    isOpen={isFormProjectDropdownOpen}
                    setIsOpen={setIsFormProjectDropdownOpen}
                    dropdownRef={formProjectDropdownRef}
                    label="Project"
                    compact={true}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Epic (optional)</label>
                  <CustomDropdown
                    value={formData.epic_id}
                    onChange={(e) => setFormData({ ...formData, epic_id: e.target.value, feature_id: '' })}
                    options={epics}
                    placeholder="No Epic"
                    disabled={submittingStory || !formData.project_id}
                    loadMore={loadMoreFormEpics}
                    loading={loadingMoreFormEpics}
                    isOpen={isFormEpicDropdownOpen}
                    setIsOpen={setIsFormEpicDropdownOpen}
                    dropdownRef={formEpicDropdownRef}
                    label="Epic"
                    compact={true}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Feature (optional)</label>
                  <CustomDropdown
                    value={formData.feature_id}
                    onChange={(e) => setFormData({ ...formData, feature_id: e.target.value })}
                    options={filteredFeaturesForForm}
                    placeholder="No Feature"
                    disabled={submittingStory || !formData.project_id}
                    hasMore={hasMoreFormFeatures}
                    loadMore={loadMoreFormFeatures}
                    loading={loadingMoreFormFeatures}
                    isOpen={isFormFeatureDropdownOpen}
                    setIsOpen={setIsFormFeatureDropdownOpen}
                    dropdownRef={formFeatureDropdownRef}
                    label="Feature"
                    compact={true}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Title *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                    required
                    disabled={submittingStory}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600 resize-none"
                    rows="3"
                    disabled={submittingStory}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Acceptance Criteria</label>
                  <textarea
                    value={formData.acceptance_criteria}
                    onChange={(e) => setFormData({ ...formData, acceptance_criteria: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600 resize-none"
                    rows="3"
                    placeholder="Examples: login works, error on invalid password, mobile friendly"
                    disabled={submittingStory}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Priority</label>
                    <select
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                      disabled={submittingStory}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Story Points</label>
                    <input
                      type="number"
                      value={formData.story_points}
                      onChange={(e) => setFormData({ ...formData, story_points: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                      disabled={submittingStory}
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-2 px-5 py-4 border-t border-slate-100 bg-slate-50 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => !submittingStory && setShowForm(false)}
                  disabled={submittingStory}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingStory}
                  className="flex-1 px-4 py-2 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {submittingStory ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      {editId ? 'Saving…' : 'Creating…'}
                    </>
                  ) : (
                    <>{editId ? 'Update' : 'Create'}</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TWO-COLUMN LAYOUT */}
      {searchFilteredPending.length === 0 && searchFilteredCompleted.length === 0 ? (
        <div className="text-center py-16 border border-dashed rounded-xl text-slate-600 bg-white">
          <FolderKanban className="w-12 h-12 mx-auto mb-4 text-slate-400" />
          <p className="text-lg font-semibold mb-1">No user stories found</p>
          <p className="text-slate-500 text-sm">
            Create a new story to get started
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* PENDING STORIES COLUMN */}
          <div className="bg-white rounded-2xl border shadow-sm p-6">
            <div className="flex items-center justify-between mb-4 pb-3 border-b">
              <div className="flex items-center gap-2">
                <ListTodo className="w-5 h-5 text-yellow-600" />
                <h2 className="text-lg font-bold text-slate-900">Pending Stories</h2>
                <span className="px-2 py-0.5 bg-yellow-100 text-yellow-800 text-xs font-semibold rounded-full">
                  {searchFilteredPending.length}
                </span>
              </div>
            </div>
            
            <div className="space-y-3 max-h-[calc(100vh-300px)] overflow-y-auto pr-2">
              {searchFilteredPending.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <Clock className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  <p className="text-sm">No pending stories</p>
                </div>
              ) : (
                searchFilteredPending.map((item) => (
                  <StoryCard key={item.id} item={item} />
                ))
              )}
            </div>
          </div>

          {/* COMPLETED STORIES COLUMN */}
          <div className="bg-white rounded-2xl border shadow-sm p-6">
            <div className="flex items-center justify-between mb-4 pb-3 border-b">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-green-600" />
                <h2 className="text-lg font-bold text-slate-900">Completed Stories</h2>
                <span className="px-2 py-0.5 bg-green-100 text-green-800 text-xs font-semibold rounded-full">
                  {searchFilteredCompleted.length}
                </span>
              </div>
            </div>
            
            <div className="space-y-3 max-h-[calc(100vh-300px)] overflow-y-auto pr-2">
              {searchFilteredCompleted.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <CheckCircle className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  <p className="text-sm">No completed stories yet</p>
                </div>
              ) : (
                searchFilteredCompleted.map((item) => (
                  <StoryCard key={item.id} item={item} />
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Load More Button */}
      {hasMore && (pendingStories.length > 0 || completedStories.length > 0) && (
        <div className="flex justify-center mt-4">
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="px-5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold hover:bg-slate-50 shadow-sm disabled:opacity-60 inline-flex items-center gap-2 transition"
          >
            {loadingMore ? (
              <>
                <span className="h-4 w-4 border-2 border-slate-300 border-t-transparent rounded-full animate-spin" />
                Loading...
              </>
            ) : (
              <>See more stories</>
            )}
          </button>
        </div>
      )}
      </div> {/* end body */}
    </div>
  );
};

export default UserStories;
