// import React, { useState, useEffect } from 'react';
// import { sprintsAPI } from '../../services/api';
// import { Calendar, FileText, Briefcase, CheckCircle, X, AlertCircle } from 'lucide-react';
// // import { toaster } from 'react-hot-toast';
// import toast from "react-hot-toast";

// const SprintForm = ({ sprint, projects, onSuccess, onCancel }) => {
//   const [formData, setFormData] = useState({
//     name: '',
//     description: '',
//     project_id: '',
//     start_date: '',
//     end_date: '',
//     status: 'planning'
//   });
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState('');

//   useEffect(() => {
//     if (sprint) {
//       setFormData({
//         name: sprint.name,
//         description: sprint.description || '',
//         project_id: sprint.project_id,
//         start_date: sprint.start_date.split('T')[0],
//         end_date: sprint.end_date.split('T')[0],
//         status: sprint.status
//       });
//     }
//   }, [sprint]);

//   const handleChange = (e) => {
//     const { name, value } = e.target;
//     setFormData(prev => ({
//       ...prev,
//       [name]: value
//     }));
//   };

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     setError('');
    
//     if (!formData.name.trim()) {
//       setError('Sprint name is required');
//       return;
//     }
//     if (!formData.project_id) {
//       setError('Project is required');
//       return;
//     }
//     if (!formData.start_date || !formData.end_date) {
//       setError('Start and end dates are required');
//       return;
//     }
//     if (new Date(formData.end_date) < new Date(formData.start_date)) {
//       setError('End date must be after start date');
//       return;
//     }

//     setLoading(true);
//     try {
//       if (sprint) {
//         await sprintsAPI.update(sprint.id, formData);
//         toast.success('Sprint updated successfully');
//       } else {
//         await sprintsAPI.create(formData);
//         toast.success('Sprint created successfully');
//       }
//       onSuccess();
//     } catch (error) {
//       console.error('Error saving sprint:', error);
//       setError(error.response?.data?.detail || 'Failed to save sprint');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const statusOptions = [
//     { value: 'planning', label: 'Planning', icon: '📋', color: 'bg-slate-500' },
//     { value: 'active', label: 'Active', icon: '🚀', color: 'bg-brand-600' },
//     { value: 'completed', label: 'Completed', icon: '✅', color: 'bg-emerald-500' },
//   ];

//   return (
//     <form onSubmit={handleSubmit} className="p-8">
//       {/* Header */}
//       <div className="flex justify-between items-center mb-6">
//         <div>
//           <h2 className="text-3xl font-black text-slate-900">
//             {sprint ? 'Edit Sprint' : 'Create New Sprint'}
//           </h2>
//           <p className="text-sm text-slate-600 mt-1">
//             {sprint ? 'Update sprint details' : 'Set up a new sprint for your project'}
//           </p>
//         </div>
//         <button
//           type="button"
//           onClick={onCancel}
//           className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
//         >
//           <X className="h-6 w-6 text-slate-400" />
//         </button>
//       </div>

//       {error && (
//         <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-3">
//           <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
//           <p className="text-sm font-medium">{error}</p>
//         </div>
//       )}

//       <div className="space-y-5">
//         {/* Sprint Name */}
//         <div>
//           <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
//             <FileText className="h-4 w-4 text-brand-600" />
//             Sprint Name
//             <span className="text-red-500">*</span>
//           </label>
//           <input
//             type="text"
//             name="name"
//             value={formData.name}
//             onChange={handleChange}
//             className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 font-medium transition-all"
//             placeholder="e.g., Sprint 1, Q1 Sprint, Feature Release"
//             required
//           />
//         </div>

//         {/* Project */}
//         <div>
//           <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
//             <Briefcase className="h-4 w-4 text-brand-600" />
//             Project
//             <span className="text-red-500">*</span>
//           </label>
//           <select
//             name="project_id"
//             value={formData.project_id}
//             onChange={handleChange}
//             className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 font-medium transition-all"
//             required
//           >
//             <option value="">Select a project</option>
//             {projects.map((project) => (
//               <option key={project.id} value={project.id}>
//                 {project.title}
//               </option>
//             ))}
//           </select>
//         </div>

//         {/* Description */}
//         <div>
//           <label className="block text-sm font-bold text-slate-700 mb-2">
//             Description
//           </label>
//           <textarea
//             name="description"
//             value={formData.description}
//             onChange={handleChange}
//             rows="4"
//             className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 font-medium resize-none transition-all"
//             placeholder="Describe the sprint goals and objectives..."
//           />
//         </div>

//         {/* Dates */}
//         <div className="grid grid-cols-2 gap-4">
//           <div>
//             <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
//               <Calendar className="h-4 w-4 text-emerald-600" />
//               Start Date
//               <span className="text-red-500">*</span>
//             </label>
//             <input
//               type="date"
//               name="start_date"
//               value={formData.start_date}
//               onChange={handleChange}
//               className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 font-medium transition-all"
//               required
//             />
//           </div>

//           <div>
//             <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
//               <Calendar className="h-4 w-4 text-rose-600" />
//               End Date
//               <span className="text-red-500">*</span>
//             </label>
//             <input
//               type="date"
//               name="end_date"
//               value={formData.end_date}
//               onChange={handleChange}
//               className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 font-medium transition-all"
//               required
//             />
//           </div>
//         </div>

//         {/* Status */}
//         <div>
//           <label className="block text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
//             <CheckCircle className="h-4 w-4 text-brand-600" />
//             Status
//           </label>
//           <div className="grid grid-cols-3 gap-4">
//             {statusOptions.map((option) => (
//               <label
//                 key={option.value}
//                 className={`relative flex items-center justify-between p-4 border rounded-xl cursor-pointer transition-all ${
//                   formData.status === option.value
//                     ? 'border-brand-600 bg-red-50 shadow-lg'
//                     : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md'
//                 }`}
//               >
//                 <div className="flex items-center gap-3">
//                   <div className={`text-2xl transition-transform ${
//                     formData.status === option.value ? '' : ''
//                   }`}>
//                     {option.icon}
//                   </div>
//                   <div>
//                     <p className={`text-sm font-bold ${
//                       formData.status === option.value ? 'text-brand-600' : 'text-slate-700'
//                     }`}>
//                       {option.label}
//                     </p>
//                   </div>
//                 </div>
//                 <input
//                   type="radio"
//                   name="status"
//                   value={option.value}
//                   checked={formData.status === option.value}
//                   onChange={handleChange}
//                   className="w-5 h-5 text-brand-600 focus:ring-2 focus:ring-brand-600"
//                 />
//               </label>
//             ))}
//           </div>
//         </div>

//         {/* Actions */}
//         <div className="flex justify-end gap-3 pt-6 border-t-2 border-slate-100">
//           <button
//             type="button"
//             onClick={onCancel}
//             className="px-6 py-3 border border-slate-300 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all"
//             disabled={loading}
//           >
//             Cancel
//           </button>
//           <button
//             type="submit"
//             className="px-6 py-3 border border-transparent rounded-xl text-sm font-bold text-white bg-brand-600 hover:bg-brand-700  shadow-sm disabled:opacity-50 transition-all inline-flex items-center gap-2"
//             disabled={loading}
//           >
//             {loading ? (
//               <>
//                 <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
//                 Saving...
//               </>
//             ) : (
//               <>
//                 <CheckCircle className="h-5 w-5" />
//                 {sprint ? 'Update Sprint' : 'Create Sprint'}
//               </>
//             )}
//           </button>
//         </div>
//       </div>
//     </form>
//   );
// };

// export default SprintForm;



import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { sprintsAPI, projectsAPI } from '../../services/api';
import { CheckCircle, X, AlertCircle, LayoutGrid } from 'lucide-react';
// import { toaster } from 'react-hot-toast';
import toast from "react-hot-toast";

const SprintForm = ({ sprint: sprintProp, projects: projectsProp, onSuccess: onSuccessProp, onCancel: onCancelProp }) => {
  const embedded = projectsProp !== undefined;
  const { id: routeSprintId } = useParams();
  const navigate = useNavigate();
  const [internalSprint, setInternalSprint] = useState(null);
  const [internalProjects, setInternalProjects] = useState([]);
  const [pageLoading, setPageLoading] = useState(!embedded);
  const [loadError, setLoadError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    goal: '',
    project_id: '',
    start_date: '',
    end_date: '',
    status: 'planning'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const resolvedSprint = embedded ? sprintProp : internalSprint;
  const resolvedProjects = embedded ? projectsProp : internalProjects;

  useEffect(() => {
    if (embedded) return undefined;
    let cancelled = false;
    setLoadError('');
    (async () => {
      setPageLoading(true);
      try {
        const projectsRes = await projectsAPI.getAll();
        if (cancelled) return;
        setInternalProjects(projectsRes.data || []);
        if (routeSprintId) {
          const sprintRes = await sprintsAPI.getOne(routeSprintId);
          if (cancelled) return;
          setInternalSprint(sprintRes.data);
        } else {
          setInternalSprint(null);
        }
      } catch (err) {
        console.error('SprintForm load:', err);
        if (!cancelled) {
          setLoadError(err.response?.data?.detail || 'Failed to load sprint or projects');
        }
      } finally {
        if (!cancelled) setPageLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [embedded, routeSprintId]);

  useEffect(() => {
    if (resolvedSprint) {
      setFormData({
        name: resolvedSprint.name || '',
        goal: resolvedSprint.goal === null || resolvedSprint.goal === undefined ? '' : String(resolvedSprint.goal),
        project_id: resolvedSprint.project_id || '',
        start_date: resolvedSprint.start_date ? resolvedSprint.start_date.split('T')[0] : '',
        end_date: resolvedSprint.end_date ? resolvedSprint.end_date.split('T')[0] : '',
        status: resolvedSprint.status || 'planning'
      });
    } else {
      setFormData({
        name: '',
        goal: '',
        project_id: '',
        start_date: '',
        end_date: '',
        status: 'planning'
      });
    }
  }, [resolvedSprint]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleCancel = () => {
    if (embedded) {
      onCancelProp();
    } else if (routeSprintId) {
      navigate(`/sprints/${routeSprintId}`);
    } else {
      navigate('/sprints');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!formData.name.trim()) {
      setError('Sprint name is required');
      return;
    }
    if (!formData.project_id) {
      setError('Project is required');
      return;
    }
    if (!formData.start_date || !formData.end_date) {
      setError('Start and end dates are required');
      return;
    }
    if (new Date(formData.end_date) < new Date(formData.start_date)) {
      setError('End date must be after start date');
      return;
    }

    setLoading(true);
    try {
      let savedId = resolvedSprint?.id;
      if (resolvedSprint) {
        await sprintsAPI.update(resolvedSprint.id, formData);
        toast.success('Sprint updated successfully');
      } else {
        const res = await sprintsAPI.create(formData);
        savedId = res.data?.id;
        toast.success('Sprint created successfully');
      }
      if (embedded) {
        onSuccessProp?.(savedId);
      } else if (routeSprintId) {
        navigate(`/sprints/${routeSprintId}`);
      } else if (savedId) {
        navigate(`/sprints/${savedId}`);
      } else {
        navigate('/sprints');
      }
    } catch (error) {
      console.error('Error saving sprint:', error);
      setError(error.response?.data?.detail || 'Failed to save sprint');
    } finally {
      setLoading(false);
    }
  };

  const statusOptions = [
    { value: 'planning', label: 'Planning', icon: '📋', color: 'bg-slate-500' },
    { value: 'active', label: 'Active', icon: '🚀', color: 'bg-brand-600' },
    { value: 'completed', label: 'Completed', icon: '✅', color: 'bg-emerald-500' },
  ];

  if (!embedded && pageLoading) {
    return (
      <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl px-8 py-10 shadow-2xl border border-slate-200 flex flex-col items-center gap-3">
          <div className="h-8 w-8 border-3 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading…</p>
        </div>
      </div>
    );
  }

  if (!embedded && loadError) {
    return (
      <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 p-6 flex flex-col items-center gap-4">
          <p className="text-red-700 font-medium text-center text-sm">{loadError}</p>
          <button
            type="button"
            onClick={() => navigate('/sprints')}
            className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Back to sprints
          </button>
        </div>
      </div>
    );
  }

  const inputCls = "w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600";
  const labelCls = "block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-brand-600 flex items-center justify-center">
              <LayoutGrid className="w-3.5 h-3.5 text-white" />
            </div>
            <h2 className="font-bold text-slate-900 text-base">
              {resolvedSprint ? 'Edit Sprint' : 'New Sprint'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="overflow-y-auto px-5 py-4 space-y-3 flex-1">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <p className="text-xs font-medium">{error}</p>
              </div>
            )}

            <div>
              <label className={labelCls}>
                Sprint Name<span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className={inputCls}
                placeholder="e.g., Sprint 1, Q1 Sprint"
                required
              />
            </div>

            <div>
              <label className={labelCls}>
                Project<span className="text-red-500">*</span>
              </label>
              <select
                name="project_id"
                value={formData.project_id}
                onChange={handleChange}
                className={inputCls}
                required
              >
                <option value="">Select a project</option>
                {resolvedProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Sprint Goal</label>
              <textarea
                name="goal"
                value={formData.goal}
                onChange={handleChange}
                rows="3"
                className={`${inputCls} resize-none`}
                placeholder="Describe the sprint goals and objectives..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>
                  Start Date<span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleChange}
                  className={inputCls}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>
                  End Date<span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="end_date"
                  value={formData.end_date}
                  onChange={handleChange}
                  className={inputCls}
                  required
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className={inputCls}
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.icon} {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100 bg-slate-50 flex-shrink-0">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl disabled:opacity-50 transition-colors inline-flex items-center gap-2"
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent"></div>
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4" />
                  {resolvedSprint ? 'Update' : 'Create'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SprintForm;