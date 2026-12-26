// SprintPlanning.jsx
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { sprintBacklogAPI, sprintsAPI } from '../../services/api';

const SprintPlanning = () => {
  const { sprintId } = useParams();
  const [available, setAvailable] = useState([]);
  const [backlog, setBacklog] = useState([]);
  const [projectId, setProjectId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSprintDetails();
  }, [sprintId]);

  useEffect(() => {
    if (projectId) fetchAvailable();
  }, [projectId]);

  const fetchSprintDetails = async () => {
    try {
      const res = await sprintsAPI.getOne(sprintId);
      setProjectId(res.data.project_id);
      fetchBacklog();
    } catch (err) {
      console.error('Error fetching sprint:', err);
    }
  };

  const fetchAvailable = async () => {
    try {
      const res = await sprintBacklogAPI.getAvailableStories(projectId);
      setAvailable(res.data.stories.filter(s => !s.in_sprint));
    } catch (err) {
      console.error('Error fetching available stories:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchBacklog = async () => {
    try {
      const res = await sprintBacklogAPI.getSprintBacklog(sprintId);
      setBacklog(res.data.items || []);
    } catch (err) {
      console.error('Error fetching sprint backlog:', err);
    }
  };

  const add = async (storyId) => {
    try {
      await sprintBacklogAPI.addStoryToSprint(sprintId, storyId);
      fetchAvailable();
      fetchBacklog();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to add story');
    }
  };

  const remove = async (storyId) => {
    try {
      await sprintBacklogAPI.removeStoryFromSprint(sprintId, storyId);
      fetchAvailable();
      fetchBacklog();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to remove story');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 gap-3">
        <div className="h-8 w-8 border-[3px] border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Loading sprint planning…</p>
      </div>
    );
  }

  return (
    <div className="py-2">
      <h1 className="text-2xl font-bold text-slate-900 mb-4">Sprint Planning</h1>
      <div className="grid grid-cols-2 gap-4">
        {/* Available Stories */}
        <div className="bg-slate-100 p-3 rounded-lg">
          <h2 className="font-bold mb-3">Available Approved Stories</h2>
          {available.length === 0 ? (
            <p className="text-slate-500 text-sm">No available stories</p>
          ) : (
            available.map(s => (
              <div key={s.id} className="bg-white shadow-sm p-3 mb-2 rounded">
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-slate-600">{s.effort_points || 0} pts</p>
                <button 
                  onClick={() => add(s.id)} 
                  className="bg-brand-600 text-white px-3 py-1 rounded text-sm mt-2 hover:bg-brand-700"
                >
                  Add →
                </button>
              </div>
            ))
          )}
        </div>

        {/* Sprint Backlog */}
        <div className="bg-slate-100 p-3 rounded-lg">
          <h2 className="font-bold mb-3">Sprint Backlog</h2>
          {backlog.length === 0 ? (
            <p className="text-slate-500 text-sm">No stories in sprint yet</p>
          ) : (
            backlog.map(b => (
              <div key={b.id} className="bg-white shadow-sm p-3 mb-2 rounded">
                <p className="font-semibold">{b.title}</p>
                <p className="text-sm text-slate-600">{b.effort_points || 0} pts</p>
                <button 
                  onClick={() => remove(b.user_story_id)} 
                  className="bg-slate-100 text-slate-700 px-3 py-1 rounded text-sm mt-2 hover:bg-slate-200"
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default SprintPlanning;