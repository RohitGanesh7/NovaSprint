import React, { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { sprintBacklogAPI, sprintsAPI, authAPI, projectsAPI } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { 
  Target, Layers, Plus, Trash2, CheckCircle, 
  Sparkles, ArrowRight, Bug, User, List, ChevronDown, Loader, Loader2
} from 'lucide-react';
import { bugsAPI } from "../services/api";
import { formatRoleLabel } from "../utils/roleDisplay";

export default function Backlog() {
  const { user } = useAuth();
  const canWrite = ['scrum_master', 'PROJECT_MANAGER'].includes(user?.role);

  const [sprints, setSprints] = useState([]);
  const [selectedSprintId, setSelectedSprintId] = useState("");
  const [availableStories, setAvailableStories] = useState([]);
  const [sprintStories, setSprintStories] = useState([]);
  const [sprint, setSprint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [availableBugFixes, setAvailableBugFixes] = useState([]);
  const [sprintBugFixes, setSprintBugFixes] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [users, setUsers] = useState([]);
  const [bugAssignments, setBugAssignments] = useState({});
  const [bugLoading, setBugLoading] = useState(false);
  
  // Pagination states
  const [storyPage, setStoryPage] = useState(1);
  const [storyHasMore, setStoryHasMore] = useState(true);
  const [loadingStories, setLoadingStories] = useState(false);
  const [backlogPage, setBacklogPage] = useState(1);
  const [backlogHasMore, setBacklogHasMore] = useState(true);
  const [loadingBacklog, setLoadingBacklog] = useState(false);
  const [sprintBugPage, setSprintBugPage] = useState(1);
  const [sprintBugHasMore, setSprintBugHasMore] = useState(true);
  const [loadingSprintBugs, setLoadingSprintBugs] = useState(false);
  const [projectPage, setProjectPage] = useState(1);
  const [projectHasMore, setProjectHasMore] = useState(true);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [bugPage, setBugPage] = useState(1);
  const [bugHasMore, setBugHasMore] = useState(true);

  // Task Management States
  const [selectedStoryForTasks, setSelectedStoryForTasks] = useState("");
  const [availableTasks, setAvailableTasks] = useState([]);
  const [taskLoading, setTaskLoading] = useState(false);
  const [taskPage, setTaskPage] = useState(1);
  const [taskHasMore, setTaskHasMore] = useState(true);

  /** Sprint backlog add/remove in-flight (per-button spinners) */
  const [addingTaskId, setAddingTaskId] = useState(null);
  const [addingStoryId, setAddingStoryId] = useState(null);
  const [removingSprintKey, setRemovingSprintKey] = useState(null);
  const [addingBugId, setAddingBugId] = useState(null);
  const [removingBugId, setRemovingBugId] = useState(null);

  const sprintMutationBusy =
    addingTaskId != null ||
    addingStoryId != null ||
    removingSprintKey != null ||
    addingBugId != null ||
    removingBugId != null;

  // Custom Dropdown States
  const [showStoryDropdown, setShowStoryDropdown] = useState(false);
  const [storyDropdownPage, setStoryDropdownPage] = useState(1);
  const [storyDropdownHasMore, setStoryDropdownHasMore] = useState(true);
  const [loadingMoreStories, setLoadingMoreStories] = useState(false);
  const storyDropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (storyDropdownRef.current && !storyDropdownRef.current.contains(event.target)) {
        setShowStoryDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch stories for dropdown with pagination
  const fetchStoriesForDropdown = async (page = 1, append = false) => {
    try {
      if (!append) {
        setLoadingMoreStories(true);
      }

      const skip = (page - 1) * 10;
      const res = await sprintBacklogAPI.getAvailableStories(skip, 10, selectedSprintId);

      const data = res.data;
      const newStories = data.stories || [];

      setAvailableStories(prev => append ? [...prev, ...newStories] : newStories);

      const total = data.total || 0;
      setStoryDropdownHasMore(page * 10 < total);
      setStoryDropdownPage(page + 1);
    } catch (err) {
      console.error("Error fetching stories for dropdown:", err);
      toast.error("Failed to load stories");
    } finally {
      setLoadingMoreStories(false);
    }
  };

  // Fetch available tasks for selected story
  const fetchAvailableTasksForStory = async (storyId, page = 1, append = false) => {
    if (!storyId) return;
    
    try {
      if (!append) {
        setAvailableTasks([]);
        setTaskLoading(true);
      }

      const skip = (page - 1) * 10;
      const res = await sprintBacklogAPI.getAvailableTasksForStory(storyId, skip, 10);
      
      const tasks = res.data?.tasks || [];
      
      setAvailableTasks((prev) => append ? [...prev, ...tasks] : tasks);
      
      const total = res.data?.total || 0;
      setTaskHasMore(total > page * 10);
      setTaskPage(page + 1);
      
    } catch (err) {
      console.error("❌ Error fetching available tasks:", err);
      toast.error("Failed to load available tasks");
    } finally {
      setTaskLoading(false);
    }
  };

  // Add task to sprint
  const addTaskToSprint = async (taskId) => {
    if (sprintMutationBusy) return;
    setAddingTaskId(taskId);
    try {
      await sprintBacklogAPI.addTaskToSprint(selectedSprintId, taskId);
      toast.success("Task added to sprint successfully");

      // Remove from available list
      setAvailableTasks((prev) => prev.filter((task) => task.id !== taskId));

      // Refresh sprint backlog
      await fetchBacklog(1, false);
    } catch (err) {
      console.error("Error adding task to sprint:", err);
      toast.error(err.response?.data?.detail || "Failed to add task to sprint");
    } finally {
      setAddingTaskId(null);
    }
  };

  // Remove task from sprint
  const removeTaskFromSprint = async (taskId) => {
    if (!window.confirm("Remove this task from sprint?")) return;
    if (sprintMutationBusy) return;

    setRemovingSprintKey(`task:${taskId}`);
    try {
      await sprintBacklogAPI.removeTaskFromSprint(selectedSprintId, taskId);
      toast.success("Task removed from sprint");

      // Reload sprint backlog
      await fetchBacklog(1, false);

      // Reload available tasks if a story is selected
      if (selectedStoryForTasks) {
        setTaskPage(1);
        setTaskHasMore(true);
        await fetchAvailableTasksForStory(selectedStoryForTasks, 1, false);
      }
    } catch (err) {
      console.error("Error removing task from sprint:", err);
      toast.error(err.response?.data?.detail || "Failed to remove task");
    } finally {
      setRemovingSprintKey(null);
    }
  };

  const fetchAvailableBugFixes = async (projectId, page = 1, append = false) => {
    if (!projectId) return;
    try {
      if (!append) {
        setAvailableBugFixes([]);
        setBugAssignments({});
        setBugLoading(true);
      }

      const res = await bugsAPI.getAvailableProjectBugs(projectId, page);
      const bugs = (res.data?.data || []).map((bug) => ({
        id: bug.id,
        title: bug.bug_title || "Untitled Bug",
        status: bug.status,
        severity: bug.severity,
        priority: bug.priority,
        reported_by_name: bug.reported_by_name,
        in_progress_by_name: bug.in_progress_by_name,
      }));

      setAvailableBugFixes((prev) => append ? [...prev, ...bugs] : bugs);

      const total = res.data?.total || 0;
      const limit = res.data?.limit || 10;
      const nextPage = page + 1;

      setBugPage(nextPage);
      setBugHasMore(total > nextPage * limit);
    } catch (err) {
      console.error("❌ Error fetching available bugs:", err);
      toast.error("Failed to load available bugs");
    } finally {
      setBugLoading(false);
    }
  };

  const fetchSprintBugFixes = async (sprintId, page = 1, append = false) => {
    try {
      setLoadingSprintBugs(true);

      const skip = (page - 1) * 10;
      const res = await sprintBacklogAPI.getSprintBugFixes(sprintId, skip, 10);

      const bugs = res.data.bug_fixes || [];

      setSprintBugFixes(prev => append ? [...prev, ...bugs] : bugs);

      const total = res.data.total || 0;
      setSprintBugHasMore(page * 10 < total);

      if (append) setSprintBugPage(page + 1);
      else setSprintBugPage(2);

    } catch (err) {
      console.error("Error fetching sprint bugs", err);
    } finally {
      setLoadingSprintBugs(false);
    }
  };

  useEffect(() => {
    if (sprint) {
      if (selectedProject) {
        fetchAvailableBugFixes(selectedProject);
        fetchProjectMembers(selectedProject);
      }
      fetchSprintBugFixes(selectedSprintId);
    }
  }, [sprint, selectedSprintId, selectedProject]);

  const fetchProjectMembers = async (projectId) => {
    try {
      const res = await projectsAPI.getMembers(projectId);
      setUsers(res.data || []);
    } catch (error) {
      console.error('Error fetching members:', error);
      setUsers([]);
    }
  };

  useEffect(() => {
    if (selectedStoryForTasks) {
      fetchAvailableTasksForStory(selectedStoryForTasks);
    }
  }, [selectedStoryForTasks]);

  useEffect(() => {
    fetchSprints();
    fetchUsers();
    fetchProjects();
  }, []);

  useEffect(() => {
    if (selectedSprintId) {
      fetchSprintDetails();
    }
  }, [selectedSprintId]);

  const fetchSprints = async () => {
    try {
      const res = await sprintsAPI.getAll({ skip: 0, limit: 1000 });
      const data = res.data || {};
      const sprintsList = Array.isArray(data) ? data : (data.sprints || []);

      setSprints(sprintsList);

      const activeSprint = sprintsList.find(
        (s) => s.status === "active" || s.status === "planning"
      );

      if (activeSprint) {
        setSelectedSprintId(String(activeSprint.id));
      } else if (sprintsList.length > 0) {
        setSelectedSprintId(String(sprintsList[0].id));
      }
    } catch (err) {
      console.error("Error fetching sprints", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSprintDetails = async () => {
    try {
      const res = await sprintsAPI.getOne(selectedSprintId);
      setSprint(res.data);
      fetchBacklog();
      fetchStoriesForDropdown();
    } catch (err) {
      console.error("Error fetching sprint details", err);
    }
  };

  const fetchAvailable = async (page = 1, append = false) => {
    try {
      setLoadingStories(true);

      const skip = (page - 1) * 10;
      const res = await sprintBacklogAPI.getAvailableStories(skip, 10, selectedSprintId);

      const data = res.data;
      const newStories = data.stories || [];

      setAvailableStories(prev => append ? [...prev, ...newStories] : newStories);

      const total = data.total || 0;
      setStoryHasMore(page * 10 < total);

      setStoryPage(page + 1);
    } catch (err) {
      console.error("Error fetching available stories:", err);
    } finally {
      setLoadingStories(false);
    }
  };

  const fetchBacklog = async (page = 1, append = false) => {
    try {
      setLoadingBacklog(true);

      const skip = (page - 1) * 10;
      const res = await sprintBacklogAPI.getSprintTasks(selectedSprintId, skip, 10);

      const items = res.data.tasks || [];
      console.log("Fetched sprint backlog items:", items);
      setSprintStories(prev => append ? [...prev, ...items] : items);

      const total = res.data.total || 0;
      setBacklogHasMore(page * 10 < total);

      if (append) setBacklogPage(page + 1);
      else setBacklogPage(2);

    } catch (err) {
      console.error("Error fetching sprint backlog:", err);
    } finally {
      setLoadingBacklog(false);
    }
  };

  const fetchUsers = async () => {
    // We fetch users only when project is selected now
  };

  const fetchProjects = async (page = 1, append = false) => {
    try {
      setLoadingProjects(true);

      const limit = 10;
      const skip = (page - 1) * limit;

      const res = await projectsAPI.getAll({ skip, limit });

      const newProjects = res.data || [];

      setProjects(prev => append ? [...prev, ...newProjects] : newProjects);

      setProjectHasMore(newProjects.length === limit);

      if (append) setProjectPage(page + 1);
      else setProjectPage(2);

    } catch (err) {
      console.error("Error fetching projects:", err);
    } finally {
      setLoadingProjects(false);
    }
  };

  const addToSprint = async (storyId) => {
    if (sprintMutationBusy) return;
    setAddingStoryId(storyId);
    try {
      await sprintBacklogAPI.addStoryToSprint(selectedSprintId, storyId);
      await fetchBacklog(1, false);
      fetchSprintDetails();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to add story");
    } finally {
      setAddingStoryId(null);
    }
  };

  const removeFromSprint = async (storyId) => {
    if (!window.confirm("Remove this story from sprint?")) return;
    if (sprintMutationBusy) return;

    setRemovingSprintKey(`story:${storyId}`);
    try {
      await sprintBacklogAPI.removeStoryFromSprint(selectedSprintId, storyId);
      await fetchBacklog(1, false);
      fetchSprintDetails();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to remove story");
    } finally {
      setRemovingSprintKey(null);
    }
  };

  const addBugToSprint = async (bugId) => {
    const assignedTo = bugAssignments[bugId];
    if (!assignedTo) {
      toast.error("Please assign a user before adding the bug to sprint");
      return;
    }
    if (sprintMutationBusy) return;

    setAddingBugId(bugId);
    try {
      await sprintBacklogAPI.addBugToSprint(selectedSprintId, bugId, {
        assigned_to: assignedTo,
      });

      toast.success("Bug added to sprint successfully");
      setAvailableBugFixes((prev) => prev.filter((bug) => bug.id !== bugId));
      await fetchSprintBugFixes(selectedSprintId);
    } catch (err) {
      console.error("Error adding bug to sprint:", err);
      toast.error(err.response?.data?.detail || "Failed to add bug to sprint");
    } finally {
      setAddingBugId(null);
    }
  };

  const removeBugFromSprint = async (bugId) => {
    if (!window.confirm("Remove this bug from sprint?")) return;
    if (sprintMutationBusy) return;

    setRemovingBugId(bugId);
    try {
      await sprintBacklogAPI.removeBugFromSprint(selectedSprintId, bugId);
      toast.success("Bug removed from sprint");

      await fetchSprintBugFixes(selectedSprintId);

      if (selectedProject) {
        setBugPage(1);
        setBugHasMore(true);
        await fetchAvailableBugFixes(selectedProject, 1, false);
      }
    } catch (err) {
      console.error("Error removing bug from sprint:", err);
      toast.error(err.response?.data?.detail || "Failed to remove bug");
    } finally {
      setRemovingBugId(null);
    }
  };

  const getPriorityColor = (priority) => {
    const colors = {
      low: "bg-slate-100 text-slate-700 border-slate-200",
      medium: "bg-yellow-100 text-yellow-700 border-yellow-200",
      high: "bg-orange-100 text-orange-700 border-orange-200",
      critical: "bg-red-100 text-red-700 border-red-200",
    };
    return colors[priority] || "bg-slate-100 text-slate-700 border-slate-200";
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-96">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-slate-200"></div>
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-t-brand-600 absolute top-0 left-0"></div>
        </div>
        <p className="mt-4 text-slate-600 font-medium">Loading Sprint Backlog...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="relative overflow-hidden bg-white rounded-2xl shadow-md border border-red-100/50 p-4">

        <div className="relative">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 shadow-md">
                <Target className="h-3.5 w-3.5 text-white" />
                <span className="text-[11px] font-black text-white uppercase tracking-wider">
                  {sprint?.name || "Sprint Backlog"}
                </span>
              </div>

              {/* Sprint Summary Inline */}
              {selectedSprintId && sprintStories.length > 0 && (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-white rounded-lg border border-blue-100 shadow-sm">
                    <Layers className="h-3 w-3 text-blue-500" />
                    <span className="text-xs font-bold text-slate-900">{sprintStories.length}</span>
                  </div>
                  
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-white rounded-lg border border-purple-100 shadow-sm">
                    <Sparkles className="h-3 w-3 text-purple-500" />
                    <span className="text-xs font-bold text-slate-900">
                      {sprintStories.reduce((sum, item) => sum + (item.effort_points || 0), 0)}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-white rounded-lg border border-green-100 shadow-sm">
                    <CheckCircle className="h-3 w-3 text-green-500" />
                    <span className="text-xs font-bold text-slate-900">
                      {sprintStories.reduce((sum, item) => sum + (item.total_tasks || 0), 0)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <select
              value={selectedSprintId}
              onChange={(e) => setSelectedSprintId(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg font-bold text-xs text-slate-700 bg-white hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-600 transition-all shadow-sm min-w-[200px]"
            >
              <option value="">Select a Sprint</option>
              {Array.isArray(sprints) &&
                sprints.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name} ({s.status})
                  </option>
                ))}
            </select>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Sprint Backlog</h1>
              {sprint && (
                <div className="mt-1 flex items-center gap-3 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">
                    {sprint.status}
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {new Date(sprint.start_date).toLocaleDateString()} -{" "}
                    {new Date(sprint.end_date).toLocaleDateString()}
                  </span>
                  <Link
                    to={`/sprints/${sprint.id}`}
                    className="text-[11px] font-bold text-brand-600 hover:underline"
                  >
                    Open sprint details →
                  </Link>
                </div>
              )}
            </div>
            
            <p className="text-xs text-slate-500 font-medium">
              Assign User Stories & Tasks to this sprint
            </p>
          </div>
        </div>
      </div>

      {!selectedSprintId ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200 shadow-lg">
          <div className="inline-flex p-5 bg-slate-100 rounded-3xl mb-6">
            <Target className="h-16 w-16 text-slate-400" />
          </div>
          <h3 className="text-xl font-semibold text-slate-900 mb-2">Select a Sprint</h3>
          <p className="text-slate-600">Choose a sprint from the dropdown above to manage its backlog</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 auto-rows-fr">
          {/* Available Stories/Tasks */}
          <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-visible">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-500 rounded-lg shadow-lg">
                    <Layers className="h-5 w-5 text-slate-700" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {selectedStoryForTasks ? "Available Tasks" : "Available Stories"}
                  </h2>
                </div>
                <span className="inline-flex items-center px-3 py-1 rounded-lg bg-slate-200 text-slate-700 text-sm font-bold">
                  {selectedStoryForTasks 
                    ? availableTasks.length 
                    : availableStories.filter((s) => !s.in_any_sprint).length}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-2">
                {selectedStoryForTasks 
                  ? "Tasks from selected story not in any sprint" 
                  : "Approved User Stories not yet in any sprint"}
              </p>
            </div>

            <div className="p-4">
              {/* Custom Story Selector with Load More */}
              <div className="mb-4 relative" ref={storyDropdownRef}>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Select Story to View Tasks
                </label>
                
                {/* Selected Story Display / Trigger */}
                <button
                  type="button"
                  onClick={() => setShowStoryDropdown(!showStoryDropdown)}
                  className="w-full px-4 py-3 text-left border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white hover:bg-slate-50 transition-colors flex items-center justify-between"
                >
                  <span className={selectedStoryForTasks ? "text-slate-900" : "text-slate-500"}>
                    {selectedStoryForTasks 
                      ? availableStories.find(s => s.id === parseInt(selectedStoryForTasks))?.title || "Choose a Story"
                      : "Choose a Story"}
                  </span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${showStoryDropdown ? 'rotate-180' : ''}`} />
                </button>

                {/* Custom Dropdown */}
                {showStoryDropdown && (
                  <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-xl shadow-2xl max-h-80 overflow-hidden">
                    <div className="max-h-72 overflow-y-auto">
                      {/* Clear Selection Option */}
                      <button
                        onClick={() => {
                          setSelectedStoryForTasks("");
                          setAvailableTasks([]);
                          setShowStoryDropdown(false);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-slate-50 border-b border-slate-100 text-slate-500 italic"
                      >
                        Clear Selection
                      </button>

                      {/* Story Options */}
                      {availableStories.map((story) => (
                        <button
                          key={story.id}
                          onClick={() => {
                            setSelectedStoryForTasks(String(story.id));
                            setShowStoryDropdown(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-blue-50 border-b border-slate-100 transition-colors ${
                            selectedStoryForTasks === String(story.id) ? 'bg-blue-50 font-semibold' : ''
                          }`}
                        >
                          <div className="font-medium text-slate-900">{story.title}</div>
                         
                        </button>
                      ))}

                      {/* Load More Button */}
                      {storyDropdownHasMore && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            fetchStoriesForDropdown(storyDropdownPage, true);
                          }}
                          disabled={loadingMoreStories}
                          className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100 border-t-2 border-slate-200 text-blue-600 font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          {loadingMoreStories ? (
                            <>
                              <Loader className="h-4 w-4 animate-spin" />
                              Loading...
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-4 w-4" />
                              Load More Stories
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="max-h-[500px] overflow-y-auto">
                {selectedStoryForTasks ? (
                  // Show Tasks
                  taskLoading ? (
                    <p className="text-center text-slate-500 py-12">Loading tasks...</p>
                  ) : availableTasks.length === 0 ? (
                    <div className="text-center py-12">
                      <div className="inline-flex p-4 bg-slate-100 rounded-2xl mb-4">
                        <List className="h-12 w-12 text-slate-400" />
                      </div>
                      <p className="text-slate-600 font-medium">No available tasks</p>
                      <p className="text-sm text-slate-500 mt-1">
                        All tasks from this story are in sprints
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {availableTasks.map((task) => (
                        <div
                          key={task.id}
                          className="p-4 border border-slate-200 rounded-xl bg-white hover:shadow-sm transition-all group"
                        >
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <h3 className="font-bold text-slate-900 flex-1 leading-tight">
                              {task.title}
                            </h3>
                            <span
                              className={`inline-flex items-center px-2 py-1 rounded-lg text-xs font-bold border ${getPriorityColor(
                                task.priority
                              )}`}
                            >
                              {task.priority}
                            </span>
                          </div>

                          {task.description && (
                            <p className="text-xs text-slate-600 mb-3">{task.description}</p>
                          )}

                          <div className="flex items-center gap-2 mb-3 text-xs text-slate-500">
                            <span>Status: {task.status}</span>
                          </div>

                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => addTaskToSprint(task.id)}
                              disabled={sprintMutationBusy}
                              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold rounded-xl transition-all shadow-sm group-disabled:opacity-60 disabled:cursor-not-allowed min-h-[42px]"
                            >
                              {addingTaskId === task.id ? (
                                <>
                                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                                  Adding…
                                </>
                              ) : (
                                <>
                                  <Plus className="h-4 w-4 shrink-0" />
                                  Add to Sprint
                                  <ArrowRight className="h-4 w-4 shrink-0" />
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      ))}

                      {/* Load More Button for Tasks */}
                      {taskHasMore && !taskLoading && availableTasks.length >= 10 && (
                        <div className="text-center py-3">
                          <button
                            onClick={() => fetchAvailableTasksForStory(selectedStoryForTasks, taskPage, true)}
                            className="px-5 py-2 bg-slate-100 border border-slate-300 rounded-xl text-sm font-bold hover:bg-slate-200"
                          >
                            Load More Tasks
                          </button>
                        </div>
                      )}
                    </div>
                  )
                ) : (
                  // Message when no story is selected
                  <div className="text-center py-12">
                    <div className="inline-flex p-4 bg-blue-50 rounded-2xl mb-4">
                      <Layers className="h-12 w-12 text-blue-400" />
                    </div>
                    <p className="text-slate-600 font-medium">Select a Story</p>
                    <p className="text-sm text-slate-500 mt-1">
                      Choose a story from the dropdown to view its available tasks
                    </p>
                  </div>
                )}

                {(loadingStories || taskLoading) && (
                  <p className="text-center text-slate-500 py-3">Loading...</p>
                )}
              </div>
            </div>
          </div>

          {/* Sprint Backlog */}
          <div className="bg-white rounded-3xl shadow-sm border border-green-200 overflow-hidden">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-slate-200 rounded shadow-lg">
                    <Target className="h-5 w-5 text-green-600" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-900">Sprint Backlog</h2>
                </div>
                <span className="inline-flex items-center px-3 py-1 rounded-lg bg-slate-200 text-slate-700 text-sm font-bold">
                  {sprintStories.length}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-2">User Stories & Tasks in this sprint</p>
            </div>

            <div className="p-4 max-h-[600px] overflow-y-auto">
              {sprintStories.length === 0 ? (
                <div className="text-center py-12">
                  <div className="inline-flex p-4 bg-green-50 rounded-2xl mb-4">
                    <Target className="h-12 w-12 text-green-400" />
                  </div>
                  <p className="text-slate-600 font-medium">No items in sprint yet</p>
                  <p className="text-sm text-slate-500 mt-1">
                    Add stories or tasks from the left panel
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sprintStories.map((item) => {
                    // Determine if it's a story or a task
                    const isStory = item.story_id !== undefined;
                    const isTask = item.user_story_id !== undefined;
                    const removeKey = isStory ? `story:${item.story_id}` : `task:${item.id}`;
                    const isRemovingThis = removingSprintKey === removeKey;
                    
                    // Find the story title for tasks
                    const storyTitle = isTask 
                      ? availableStories.find(s => s.id === item.user_story_id)?.title 
                      : null;

                    return (
                      <div
                        key={item.id}
                        className="p-4 border border-green-200 rounded-xl bg-green-50 hover:shadow-sm transition-all"
                      >
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex-1">
                            <h3 className="font-bold text-slate-900 leading-tight">
                              {item.title}
                            </h3>
                            
                            {/* Show story tag for tasks */}
                            {isTask && storyTitle && (
                              <div className="mt-1">
                                <span className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg border border-blue-200">
                                  <Layers className="w-3 h-3 mr-1" />
                                  Story: {storyTitle}
                                </span>
                              </div>
                            )}
                            
                            {/* Show "User Story" badge for stories */}
                            {isStory && (
                              <div className="mt-1">
                                <span className="inline-flex items-center px-2 py-1 bg-purple-100 text-purple-700 text-xs font-semibold rounded-lg border border-purple-200">
                                  <Sparkles className="w-3 h-3 mr-1" />
                                  User Story
                                </span>
                              </div>
                            )}
                          </div>
                          
                          <span
                            className={`inline-flex items-center px-2 py-1 rounded-lg text-xs font-bold border ${getPriorityColor(
                              item.priority
                            )}`}
                          >
                            {item.priority}
                          </span>
                        </div>

                        <div className="flex items-center justify-between mb-3">
                          {item.effort_points && (
                            <div className="flex items-center gap-2">
                              <Sparkles className="h-4 w-4 text-purple-500" />
                              <span className="text-sm font-semibold text-purple-700">
                                {item.effort_points} points
                              </span>
                            </div>
                          )}

                          {item.total_tasks !== undefined && (
                            <span className="text-xs text-slate-600 font-medium">
                              {item.completed_tasks || 0}/{item.total_tasks} tasks
                            </span>
                          )}
                          
                          {isTask && item.status && (
                            <span className="text-xs text-slate-600 font-medium">
                              Status: {item.status}
                            </span>
                          )}
                        </div>

                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isStory) {
                                removeFromSprint(item.story_id);
                              } else if (isTask) {
                                removeTaskFromSprint(item.id);
                              }
                            }}
                            disabled={sprintMutationBusy}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-bold rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed min-h-[42px]"
                          >
                            {isRemovingThis ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                                Removing…
                              </>
                            ) : (
                              <>
                                <Trash2 className="h-4 w-4 shrink-0" />
                                Remove from Sprint
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              
              {backlogHasMore && !loadingBacklog && sprintStories.length >= 10 && (
                <div className="text-center py-3">
                  <button
                    onClick={() => fetchBacklog(backlogPage, true)}
                    className="px-5 py-2 bg-green-100 border border-green-300 rounded-xl text-sm font-bold hover:bg-green-200"
                  >
                    Load More
                  </button>
                </div>
              )}

              {loadingBacklog && (
                <p className="text-center text-slate-500 py-3">Loading…</p>
              )}
            </div>
          </div>

          {/* Available Bug Fixes */}
          <div className="bg-white rounded-3xl shadow-sm border border-amber-200 overflow-hidden">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-200 rounded shadow-lg">
                  <Bug className="h-5 w-5 text-amber-600" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">Available Bug Fixes</h2>
              </div>

              <button
                onClick={() => {
                  const el = document.getElementById("sprint-bug-fixes");
                  if (el) el.scrollIntoView({ behavior: "smooth" });
                }}
                className="text-sm font-bold text-slate-700 bg-slate-200 px-4 py-1 rounded-xl hover:bg-slate-300 transition"
              >
                Go to Sprint Bug Fixes
              </button>
            </div>

            <div className="p-6">
              {!selectedProject ? (
                <div className="mb-4">
                  <label className="block text-sm font-bold text-slate-700 mb-2">
                    Select Project
                  </label>
                  <select
                    value={selectedProject}
                    onChange={(e) => setSelectedProject(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                  >
                    <option value="">Choose a project</option>
                    {projects.map((proj) => (
                      <option key={proj.id} value={proj.id}>
                        {proj.title}
                      </option>
                    ))}
                  </select>
                  {projectHasMore && projects.length >= 10 && (
                    <button
                      onClick={() => fetchProjects(projectPage, true)}
                      className="mt-2 px-4 py-2 bg-slate-100 border border-slate-300 rounded-xl text-sm font-bold hover:bg-slate-200"
                    >
                      Load More Projects
                    </button>
                  )}
                </div>
              ) : bugLoading ? (
                <p className="text-center text-slate-500">Loading bugs...</p>
              ) : availableBugFixes.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle className="w-12 h-12 text-amber-400 mx-auto mb-3" />
                  <p className="text-slate-600 font-medium">
                    No bugs found for this project.
                  </p>
                  <button
                    onClick={() => setSelectedProject("")}
                    className="mt-3 px-5 py-2 bg-amber-500 text-white rounded-xl font-bold hover:bg-amber-600 transition"
                  >
                    Select Another Project
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-sm font-semibold text-slate-600">
                      Showing bugs for:{" "}
                      <span className="text-amber-600 font-bold">
                        {projects.find((p) => p.id === parseInt(selectedProject))?.title}
                      </span>
                    </h3>
                    <button
                      onClick={() => setSelectedProject("")}
                      className="text-xs font-bold text-amber-600 border border-amber-300 px-3 py-1 rounded-lg hover:bg-amber-100 transition"
                    >
                      Change Project
                    </button>
                  </div>

                  <div className="max-h-[450px] overflow-y-auto space-y-3">
                    {availableBugFixes.map((bug) => (
                      <div
                        key={bug.id}
                        className="border border-amber-200 rounded-xl p-4 bg-white"
                      >
                        <div className="flex items-start gap-3 mb-3">
  <h3 className="font-bold text-slate-900">{bug.id}</h3>
  <h3 className="font-bold text-slate-900">{bug.title}</h3>
  <span className="text-xs text-slate-500">{bug.status}</span>
</div>


                        <div className="flex items-center gap-3 mb-3">
                          <User className="w-4 h-4 text-amber-600" />
                          <select
                            value={bugAssignments[bug.id] || ""}
                            onChange={(e) =>
                              setBugAssignments((prev) => ({
                                ...prev,
                                [bug.id]: e.target.value,
                              }))
                            }
                            disabled={sprintMutationBusy}
                            className="flex-1 px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-sm disabled:opacity-50"
                          >
                            <option value="">Assign to...</option>
                            {users.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} (
                                {formatRoleLabel(u.role, {
                                  isSuperAdmin:
                                    !!u.is_super_admin ||
                                    u.role === "SUPER_ADMIN",
                                })}
                                )
                              </option>
                            ))}
                          </select>
                        </div>

                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => addBugToSprint(bug.id)}
                            disabled={sprintMutationBusy}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed min-h-[40px]"
                          >
                            {addingBugId === bug.id ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                                Adding…
                              </>
                            ) : (
                              <>
                                <Plus className="h-4 w-4 shrink-0" />
                                Add Bug to Sprint
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    ))}

                    {bugHasMore && !bugLoading && availableBugFixes.length >= 10 && (
                      <div className="text-center pt-3">
                        <button
                          onClick={() =>
                            fetchAvailableBugFixes(selectedProject, bugPage, true)
                          }
                          className="px-5 py-2 text-sm font-bold bg-amber-100 hover:bg-amber-200 text-amber-700 rounded-xl border border-amber-300 transition"
                        >
                          Load More
                        </button>
                      </div>
                    )}
                    {bugLoading && (
                      <p className="text-center text-slate-500 py-3">Loading bugs...</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Sprint Bug Fixes */}
          <div id="sprint-bug-fixes" className="bg-white rounded-3xl shadow-sm border border-red-200 overflow-hidden">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-slate-200 rounded shadow-lg">
                    <Bug className="h-5 w-5 text-red-600" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-900">Sprint Bug Fixes</h2>
                </div>
                <span className="inline-flex items-center px-3 py-1 rounded-lg bg-slate-200 text-slate-700 text-sm font-bold">
                  {sprintBugFixes.length}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-2">
                Bug fix tasks already in this sprint
              </p>
            </div>

            <div className="p-4 max-h-[600px] overflow-y-auto">
              {sprintBugFixes.length === 0 ? (
                <div className="text-center py-12">
                  <div className="inline-flex p-4 bg-red-50 rounded-2xl mb-4">
                    <Bug className="h-12 w-12 text-red-400" />
                  </div>
                  <p className="text-slate-600 font-medium">No bug fixes in sprint</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sprintBugFixes.map((bug) => (
                    <div
                      key={bug.id}
                      className="p-4 border border-red-200 rounded-xl bg-white hover:shadow-sm transition-all"
                    >
                      <div className="flex items-start justify-between mb-2 gap-4">
                        <h3 className="font-bold text-slate-900 flex-1">{bug.bug_title}</h3>
                        <span className="text-xs text-slate-600">{bug.assigned_to}</span>
                        <span className="text-xs text-slate-600">{bug.status}</span>
                      </div>

                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => removeBugFromSprint(bug.id)}
                          disabled={sprintMutationBusy}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-bold rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed min-h-[42px]"
                        >
                          {removingBugId === bug.id ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                              Removing…
                            </>
                          ) : (
                            <>
                              <Trash2 className="h-4 w-4 shrink-0" />
                              Remove Bug from Sprint
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              
              {sprintBugHasMore && !loadingSprintBugs && sprintBugFixes.length >= 10 && (
                <div className="text-center py-3">
                  <button
                    onClick={() => fetchSprintBugFixes(selectedSprintId, sprintBugPage, true)}
                    className="px-5 py-2 bg-red-100 border border-red-300 text-red-700 rounded-xl text-sm font-bold hover:bg-red-200"
                  >
                    Load More
                  </button>
                </div>
              )}

              {loadingSprintBugs && (
                <p className="text-center text-slate-500 py-3">Loading…</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
