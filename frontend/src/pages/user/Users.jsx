// // // import React, { useState, useEffect } from 'react';
// // // import { useAuth } from '../../contexts/AuthContext';
// // // import { authAPI } from '../../services/api';
// // // import { 
// // //   Plus, Edit, Trash2, User, Mail, Shield, 
// // //   Eye, EyeOff, Search, Filter
// // // } from 'lucide-react';

// // // const Users = () => {
// // //   const { user } = useAuth();
// // //   const [users, setUsers] = useState([]);
// // //   const [loading, setLoading] = useState(true);
// // //   const [showForm, setShowForm] = useState(false);
// // //   const [editingUser, setEditingUser] = useState(null);
// // //   const [searchTerm, setSearchTerm] = useState('');
// // //   const [filterRole, setFilterRole] = useState('all');
// // //   const [formData, setFormData] = useState({
// // //     name: '',
// // //     email: '',
// // //     password: '',
// // //     role: 'developer'
// // //   });
// // //   const [showPassword, setShowPassword] = useState(false);
// // //   const [error, setError] = useState('');
// // //   const [formLoading, setFormLoading] = useState(false);

// // //   useEffect(() => {
// // //     fetchUsers();
// // //   }, []);

// // //   const fetchUsers = async () => {
// // //     try {
// // //       setLoading(true);
// // //       const response = await authAPI.getUsers();
// // //       setUsers(response.data);
// // //     } catch (error) {
// // //       console.error('Error fetching users:', error);
// // //     } finally {
// // //       setLoading(false);
// // //     }
// // //   };

// // //   const handleCreateEdit = () => {
// // //     fetchUsers();
// // //     setShowForm(false);
// // //     setEditingUser(null);
// // //     setFormData({ name: '', email: '', password: '', role: 'developer' });
// // //     setError('');
// // //   };

// // //   const handleEdit = (user) => {
// // //     setEditingUser(user);
// // //     setFormData({
// // //       name: user.name,
// // //       email: user.email,
// // //       password: '',
// // //       role: user.role
// // //     });
// // //     setShowForm(true);
// // //   };

// // //   const handleDelete = async (userId) => {
// // //     if (!window.confirm('Are you sure you want to delete this user?')) return;
    
// // //     try {
// // //       await authAPI.delete(userId);
// // //       fetchUsers();
// // //     } catch (error) {
// // //       console.error('Error deleting user:', error);
// // //       alert('Failed to delete user');
// // //     }
// // //   };

// // //   const handleSubmit = async (e) => {
// // //     e.preventDefault();
// // //     setError('');

// // //     // Validation
// // //     if (!formData.name.trim()) {
// // //       setError('Name is required');
// // //       return;
// // //     }
// // //     if (!formData.email.trim()) {
// // //       setError('Email is required');
// // //       return;
// // //     }
// // //     if (!editingUser && !formData.password) {
// // //       setError('Password is required for new users');
// // //       return;
// // //     }

// // //     setFormLoading(true);
// // //     try {
// // //       if (editingUser) {
// // //         // Update user
// // //         const updateData = {
// // //           name: formData.name,
// // //           email: formData.email,
// // //           role: formData.role
// // //         };
// // //         if (formData.password) {
// // //           updateData.password = formData.password;
// // //         }
// // //         await authAPI.update(editingUser.id, updateData);
// // //       } else {
// // //         // Create new user
// // //         await authAPI.register(formData);
// // //       }
// // //       handleCreateEdit();
// // //     } catch (error) {
// // //       console.error('Error saving user:', error);
// // //       setError(error.response?.data?.detail || 'Failed to save user');
// // //     } finally {
// // //       setFormLoading(false);
// // //     }
// // //   };

// // //   const handleChange = (e) => {
// // //     const { name, value } = e.target;
// // //     setFormData(prev => ({
// // //       ...prev,
// // //       [name]: value
// // //     }));
// // //   };

// // //   const getRoleBadgeColor = (role) => {
// // //     switch(role) {
// // //       case 'COMPANY_ADMIN': return 'bg-purple-100 text-purple-800 border-purple-200';
// // //       case 'developer': return 'bg-blue-100 text-blue-800 border-blue-200';
// // //       case 'tester': return 'bg-green-100 text-green-800 border-green-200';
// // //       default: return 'bg-slate-100 text-slate-800 border-slate-200';
// // //     }
// // //   };

// // //   const getRoleIcon = (role) => {
// // //     switch(role) {
// // //       case 'COMPANY_ADMIN': return '👑';
// // //       case 'developer': return '💻';
// // //       case 'tester': return '🧪';
// // //       case 'scrum_master': return '📊';
// // //       case 'product_owner': return '📌';
// // //       case 'client': return '🤝';
// // //       default: return '👤';
// // //     }
// // //   };

// // //   // Filter users
// // //   const filteredUsers = users.filter(u => {
// // //     const matchesSearch = u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
// // //                           u.email.toLowerCase().includes(searchTerm.toLowerCase());
// // //     const matchesRole = filterRole === 'all' || u.role === filterRole;
// // //     return matchesSearch && matchesRole;
// // //   });

// // //   const isAdmin = user?.role === 'COMPANY_ADMIN' || user?.role === 'scrum_master' || user?.role === 'PROJECT_MANAGER';

// // //   if (!isAdmin) {
// // //     return (
// // //       <div className="text-center py-12">
// // //         <Shield className="mx-auto h-12 w-12 text-slate-400" />
// // //         <h3 className="mt-2 text-sm font-medium text-slate-900">Access Denied</h3>
// // //         <p className="mt-1 text-sm text-slate-500">
// // //           You don't have permission to view this page.
// // //         </p>
// // //       </div>
// // //     );
// // //   }

// // //   if (loading) {
// // //     return (
// // //       <div className="flex justify-center items-center h-64">
// // //         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-600"></div>
// // //       </div>
// // //     );
// // //   }

// // //   return (
// // //     <div>
// // //       {/* Header */}
// // //       <div className="mb-6">
// // //         <div className="flex justify-between items-center">
// // //           <div>
// // //             <h1 className="text-2xl font-bold text-slate-900">Users Management</h1>
// // //             <p className="mt-1 text-sm text-slate-500">
// // //               Manage user accounts and permissions ({filteredUsers.length} users)
// // //             </p>
// // //           </div>
// // //           <button
// // //             onClick={() => setShowForm(true)}
// // //             className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700"
// // //           >
// // //             <Plus className="h-4 w-4 mr-2" />
// // //             Add User
// // //           </button>
// // //         </div>

// // //         {/* Search and Filter */}
// // //         <div className="mt-4 flex flex-col sm:flex-row gap-3">
// // //           <div className="relative flex-1">
// // //             <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
// // //             <input
// // //               type="text"
// // //               placeholder="Search users by name or email..."
// // //               value={searchTerm}
// // //               onChange={(e) => setSearchTerm(e.target.value)}
// // //               className="pl-10 w-full px-4 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// // //             />
// // //           </div>
// // //           <select
// // //             value={filterRole}
// // //             onChange={(e) => setFilterRole(e.target.value)}
// // //             className="px-4 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// // //           >
// // //             <option value="all">All Roles</option>
// // //             <option value="admin">Admin</option>
// // //             <option value="developer">Developer</option>
// // //             <option value="tester">Tester</option>
// // //           </select>
// // //         </div>
// // //       </div>

// // //       {/* User Form Modal */}
// // //       {showForm && (
// // //         <div className="fixed inset-0 bg-slate-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
// // //           <div className="relative top-20 mx-auto p-5 border w-full max-w-md shadow-lg rounded-md bg-white">
// // //             <form onSubmit={handleSubmit} className="space-y-4">
// // //               <div className="flex justify-between items-center mb-4">
// // //                 <h2 className="text-2xl font-bold text-slate-900">
// // //                   {editingUser ? 'Edit User' : 'Add New User'}
// // //                 </h2>
// // //               </div>

// // //               {error && (
// // //                 <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
// // //                   {error}
// // //                 </div>
// // //               )}

// // //               {/* Name */}
// // //               <div>
// // //                 <label className="block text-sm font-medium text-slate-700 mb-1">
// // //                   Full Name *
// // //                 </label>
// // //                 <input
// // //                   type="text"
// // //                   name="name"
// // //                   value={formData.name}
// // //                   onChange={handleChange}
// // //                   className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// // //                   placeholder="John Doe"
// // //                   required
// // //                 />
// // //               </div>

// // //               {/* Email */}
// // //               <div>
// // //                 <label className="block text-sm font-medium text-slate-700 mb-1">
// // //                   Email *
// // //                 </label>
// // //                 <input
// // //                   type="email"
// // //                   name="email"
// // //                   value={formData.email}
// // //                   onChange={handleChange}
// // //                   className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// // //                   placeholder="john@example.com"
// // //                   required
// // //                 />
// // //               </div>

// // //               {/* Password */}
// // //               <div>
// // //                 <label className="block text-sm font-medium text-slate-700 mb-1">
// // //                   Password {editingUser && '(leave blank to keep current)'}
// // //                 </label>
// // //                 <div className="relative">
// // //                   <input
// // //                     type={showPassword ? 'text' : 'password'}
// // //                     name="password"
// // //                     value={formData.password}
// // //                     onChange={handleChange}
// // //                     className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// // //                     placeholder={editingUser ? 'Leave blank to keep current' : 'Enter password'}
// // //                   />
// // //                   <button
// // //                     type="button"
// // //                     onClick={() => setShowPassword(!showPassword)}
// // //                     className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
// // //                   >
// // //                     {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
// // //                   </button>
// // //                 </div>
// // //               </div>

// // //               {/* Role */}
// // // <div>
// // //   <label className="block text-sm font-medium text-slate-700 mb-1">
// // //     Role *
// // //   </label>

// // //   <select
// // //     name="role"
// // //     value={formData.role}
// // //     onChange={handleChange}
// // //     className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// // //     required
// // //   >
// // //     <option value="developer">Developer</option>
// // //     <option value="tester">Tester</option>
// // //     <option value="admin">Admin</option>

// // //     {/* NEW ROLES */}
// // //     <option value="scrum_master">Scrum Master</option>
// // //     <option value="product_owner">Product Owner</option>
// // //     <option value="client">Client</option>
// // //   </select>

// // //   {/* Role Descriptions */}
// // //   <p className="mt-1 text-xs text-slate-500">
// // //     {formData.role === 'admin' && '👑 Full system access'}
// // //     {formData.role === 'developer' && '💻 Can work on tasks'}
// // //     {formData.role === 'tester' && '🧪 Can test and report bugs'}
// // //     {formData.role === 'scrum_master' && '📊 Manages sprints, tasks, and workflow'}
// // //     {formData.role === 'product_owner' && '📌 Manages product backlog & prioritization'}
// // //     {formData.role === 'client' && '🤝 Read-only access to view project progress'}
// // //   </p>
// // // </div>


// // //               {/* Actions */}
// // //               <div className="flex justify-end space-x-3 pt-4 border-t">
// // //                 <button
// // //                   type="button"
// // //                   onClick={() => {
// // //                     setShowForm(false);
// // //                     setEditingUser(null);
// // //                     setFormData({ name: '', email: '', password: '', role: 'developer' });
// // //                     setError('');
// // //                   }}
// // //                   className="px-4 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50"
// // //                   disabled={formLoading}
// // //                 >
// // //                   Cancel
// // //                 </button>
// // //                 <button
// // //                   type="submit"
// // //                   className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50"
// // //                   disabled={formLoading}
// // //                 >
// // //                   {formLoading ? 'Saving...' : editingUser ? 'Update User' : 'Create User'}
// // //                 </button>
// // //               </div>
// // //             </form>
// // //           </div>
// // //         </div>
// // //       )}

// // //       {/* Users List */}
// // //       {filteredUsers.length === 0 ? (
// // //         <div className="text-center py-12 bg-white rounded-lg shadow">
// // //           <User className="mx-auto h-12 w-12 text-slate-400" />
// // //           <h3 className="mt-2 text-sm font-medium text-slate-900">No users found</h3>
// // //           <p className="mt-1 text-sm text-slate-500">
// // //             {searchTerm || filterRole !== 'all' 
// // //               ? 'Try adjusting your search or filter'
// // //               : 'Get started by creating a new user'
// // //             }
// // //           </p>
// // //         </div>
// // //       ) : (
// // //         <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
// // //           {filteredUsers.map((u) => (
// // //             <div
// // //               key={u.id}
// // //               className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow"
// // //             >
// // //               <div className="p-6">
// // //                 {/* User Icon and Role Badge */}
// // //                 <div className="flex items-start justify-between mb-4">
// // //                   <div className="flex items-center space-x-3">
// // //                     <div className="flex-shrink-0">
// // //                       <div className="h-12 w-12 rounded-full bg-brand-100 flex items-center justify-center text-2xl">
// // //                         {getRoleIcon(u.role)}
// // //                       </div>
// // //                     </div>
// // //                     <div>
// // //                       <h3 className="text-lg font-semibold text-slate-900">{u.name}</h3>
// // //                       <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getRoleBadgeColor(u.role)}`}>
// // //                         {u.role.toUpperCase()}
// // //                       </span>
// // //                     </div>
// // //                   </div>
// // //                 </div>

// // //                 {/* Email */}
// // //                 <div className="mb-4">
// // //                   <div className="flex items-center text-sm text-slate-500">
// // //                     <Mail className="h-4 w-4 mr-2" />
// // //                     <span className="truncate">{u.email}</span>
// // //                   </div>
// // //                 </div>

// // //                 {/* Actions */}
// // //                 <div className="flex space-x-2 pt-4 border-t border-slate-200">
// // //                   <button
// // //                     onClick={() => handleEdit(u)}
// // //                     className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 bg-white hover:bg-slate-50"
// // //                   >
// // //                     <Edit className="h-4 w-4 mr-1" />
// // //                     Edit
// // //                   </button>
// // //                   {u.id !== user.id && ( // Can't delete yourself
// // //                     <button
// // //                       onClick={() => handleDelete(u.id)}
// // //                       className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-red-300 rounded-md text-sm font-medium text-red-700 bg-white hover:bg-red-50"
// // //                     >
// // //                       <Trash2 className="h-4 w-4 mr-1" />
// // //                       Delete
// // //                     </button>
// // //                   )}
// // //                 </div>
// // //               </div>
// // //             </div>
// // //           ))}
// // //         </div>
// // //       )}

// // //       {/* Stats Summary */}
// // //       <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
// // //         <div className="bg-purple-50 overflow-hidden shadow rounded-lg">
// // //           <div className="p-5">
// // //             <div className="flex items-center">
// // //               <div className="flex-shrink-0">
// // //                 <Shield className="h-6 w-6 text-purple-600" />
// // //               </div>
// // //               <div className="ml-5 w-0 flex-1">
// // //                 <dl>
// // //                   <dt className="text-sm font-medium text-slate-500 truncate">
// // //                     Admins
// // //                   </dt>
// // //                   <dd className="text-2xl font-semibold text-slate-900">
// // //                     {users.filter(u => u.role === 'admin').length}
// // //                   </dd>
// // //                 </dl>
// // //               </div>
// // //             </div>
// // //           </div>
// // //         </div>

// // //         <div className="bg-blue-50 overflow-hidden shadow rounded-lg">
// // //           <div className="p-5">
// // //             <div className="flex items-center">
// // //               <div className="flex-shrink-0">
// // //                 <User className="h-6 w-6 text-blue-600" />
// // //               </div>
// // //               <div className="ml-5 w-0 flex-1">
// // //                 <dl>
// // //                   <dt className="text-sm font-medium text-slate-500 truncate">
// // //                     Developers
// // //                   </dt>
// // //                   <dd className="text-2xl font-semibold text-slate-900">
// // //                     {users.filter(u => u.role === 'developer').length}
// // //                   </dd>
// // //                 </dl>
// // //               </div>
// // //             </div>
// // //           </div>
// // //         </div>

// // //         <div className="bg-green-50 overflow-hidden shadow rounded-lg">
// // //           <div className="p-5">
// // //             <div className="flex items-center">
// // //               <div className="flex-shrink-0">
// // //                 <User className="h-6 w-6 text-green-600" />
// // //               </div>
// // //               <div className="ml-5 w-0 flex-1">
// // //                 <dl>
// // //                   <dt className="text-sm font-medium text-slate-500 truncate">
// // //                     Testers
// // //                   </dt>
// // //                   <dd className="text-2xl font-semibold text-slate-900">
// // //                     {users.filter(u => u.role === 'tester').length}
// // //                   </dd>
// // //                 </dl>
// // //               </div>
// // //             </div>
// // //           </div>
// // //         </div>
// // //       </div>
// // //     </div>
// // //   );
// // // };

// // // export default Users;



// // import React, { useState, useEffect } from 'react';
// // import { useAuth } from '../../contexts/AuthContext';
// // import { authAPI } from '../../services/api';
// // import { 
// //   Plus, Edit, Trash2, User, Mail, Shield, 
// //   Eye, EyeOff, Search, Filter, Users as UsersIcon
// // } from 'lucide-react';

// // const Users = () => {
// //   const { user } = useAuth();
// //   const [users, setUsers] = useState([]);
// //   const [loading, setLoading] = useState(true);
// //   const [showForm, setShowForm] = useState(false);
// //   const [editingUser, setEditingUser] = useState(null);
// //   const [searchTerm, setSearchTerm] = useState('');
// //   const [filterRole, setFilterRole] = useState('all');
// //   const [formData, setFormData] = useState({
// //     name: '',
// //     email: '',
// //     password: '',
// //     role: 'developer',
// //     team_name: ''
// //   });
// //   const [showPassword, setShowPassword] = useState(false);
// //   const [error, setError] = useState('');
// //   const [formLoading, setFormLoading] = useState(false);

// //   useEffect(() => {
// //     fetchUsers();
// //   }, []);

// //   const fetchUsers = async () => {
// //     try {
// //       setLoading(true);
// //       const response = await authAPI.getUsers();
// //       setUsers(response.data);
// //     } catch (error) {
// //       console.error('Error fetching users:', error);
// //     } finally {
// //       setLoading(false);
// //     }
// //   };

// //   const handleCreateEdit = () => {
// //     fetchUsers();
// //     setShowForm(false);
// //     setEditingUser(null);
// //     setFormData({ name: '', email: '', password: '', role: 'developer', team_name: '' });
// //     setError('');
// //   };

// //   const handleEdit = (user) => {
// //     setEditingUser(user);
// //     setFormData({
// //       name: user.name,
// //       email: user.email,
// //       password: '',
// //       role: user.role,
// //       team_name: user.team_name || ''
// //     });
// //     setShowForm(true);
// //   };

// //   const handleDelete = async (userId) => {
// //     if (!window.confirm('Are you sure you want to delete this user?')) return;
    
// //     try {
// //       await authAPI.delete(userId);
// //       fetchUsers();
// //     } catch (error) {
// //       console.error('Error deleting user:', error);
// //       alert('Failed to delete user');
// //     }
// //   };

// //   const handleSubmit = async (e) => {
// //     e.preventDefault();
// //     setError('');

// //     // Validation
// //     if (!formData.name.trim()) {
// //       setError('Name is required');
// //       return;
// //     }
// //     if (!formData.email.trim()) {
// //       setError('Email is required');
// //       return;
// //     }
// //     if (!editingUser && !formData.password) {
// //       setError('Password is required for new users');
// //       return;
// //     }

// //     setFormLoading(true);
// //     try {
// //       if (editingUser) {
// //         // Update user
// //         const updateData = {
// //           name: formData.name,
// //           email: formData.email,
// //           role: formData.role,
// //           team_name: formData.team_name.trim() || null
// //         };
// //         if (formData.password) {
// //           updateData.password = formData.password;
// //         }
// //         await authAPI.update(editingUser.id, updateData);
// //       } else {
// //         // Create new user
// //         const createData = {
// //           ...formData,
// //           team_name: formData.team_name.trim() || null
// //         };
// //         await authAPI.register(createData);
// //       }
// //       handleCreateEdit();
// //     } catch (error) {
// //       console.error('Error saving user:', error);
// //       setError(error.response?.data?.detail || 'Failed to save user');
// //     } finally {
// //       setFormLoading(false);
// //     }
// //   };

// //   const handleChange = (e) => {
// //     const { name, value } = e.target;
// //     setFormData(prev => ({
// //       ...prev,
// //       [name]: value
// //     }));
// //   };

// //   const getRoleBadgeColor = (role) => {
// //     switch(role) {
// //       case 'COMPANY_ADMIN': return 'bg-purple-100 text-purple-800 border-purple-200';
// //       case 'developer': return 'bg-blue-100 text-blue-800 border-blue-200';
// //       case 'tester': return 'bg-green-100 text-green-800 border-green-200';
// //       case 'scrum_master': return 'bg-orange-100 text-orange-800 border-orange-200';
// //       case 'product_owner': return 'bg-pink-100 text-pink-800 border-pink-200';
// //       case 'client': return 'bg-cyan-100 text-cyan-800 border-cyan-200';
// //       default: return 'bg-slate-100 text-slate-800 border-slate-200';
// //     }
// //   };

// //   const getRoleIcon = (role) => {
// //     switch(role) {
// //       case 'COMPANY_ADMIN': return '👑';
// //       case 'developer': return '💻';
// //       case 'tester': return '🧪';
// //       case 'scrum_master': return '📊';
// //       case 'product_owner': return '📌';
// //       case 'client': return '🤝';
// //       default: return '👤';
// //     }
// //   };

// //   // Filter users
// //   const filteredUsers = users.filter(u => {
// //     const matchesSearch = u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
// //                           u.email.toLowerCase().includes(searchTerm.toLowerCase());
// //     const matchesRole = filterRole === 'all' || u.role === filterRole;
// //     return matchesSearch && matchesRole;
// //   });

// //   // Group users by team - only if they have team_name
// //   const groupedUsers = () => {
// //     const groups = {};
// //     const usersWithTeams = [];
// //     const usersWithoutTeams = [];
    
// //     filteredUsers.forEach(u => {
// //       if (u.team_name && u.team_name.trim()) {
// //         usersWithTeams.push(u);
// //         if (!groups[u.team_name]) {
// //           groups[u.team_name] = [];
// //         }
// //         groups[u.team_name].push(u);
// //       } else {
// //         usersWithoutTeams.push(u);
// //       }
// //     });

// //     return { groups, usersWithoutTeams, hasTeams: Object.keys(groups).length > 0 };
// //   };

// //   const isAdmin = user?.role === 'COMPANY_ADMIN' || user?.role === 'scrum_master' || user?.role === 'PROJECT_MANAGER';

// //   if (!isAdmin) {
// //     return (
// //       <div className="text-center py-12">
// //         <Shield className="mx-auto h-12 w-12 text-slate-400" />
// //         <h3 className="mt-2 text-sm font-medium text-slate-900">Access Denied</h3>
// //         <p className="mt-1 text-sm text-slate-500">
// //           You don't have permission to view this page.
// //         </p>
// //       </div>
// //     );
// //   }

// //   if (loading) {
// //     return (
// //       <div className="flex justify-center items-center h-64">
// //         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-600"></div>
// //       </div>
// //     );
// //   }

// //   const { groups, usersWithoutTeams, hasTeams } = groupedUsers();

// //   return (
// //     <div>
// //       {/* Header */}
// //       <div className="mb-6">
// //         <div className="flex justify-between items-center">
// //           <div>
// //             <h1 className="text-2xl font-bold text-slate-900">Users Management</h1>
// //             <p className="mt-1 text-sm text-slate-500">
// //               Manage user accounts and permissions ({filteredUsers.length} users)
// //             </p>
// //           </div>
// //           <button
// //             onClick={() => setShowForm(true)}
// //             className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700"
// //           >
// //             <Plus className="h-4 w-4 mr-2" />
// //             Add User
// //           </button>
// //         </div>

// //         {/* Search and Filter */}
// //         <div className="mt-4 flex flex-col sm:flex-row gap-3">
// //           <div className="relative flex-1">
// //             <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
// //             <input
// //               type="text"
// //               placeholder="Search users by name or email..."
// //               value={searchTerm}
// //               onChange={(e) => setSearchTerm(e.target.value)}
// //               className="pl-10 w-full px-4 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// //             />
// //           </div>
// //           <select
// //             value={filterRole}
// //             onChange={(e) => setFilterRole(e.target.value)}
// //             className="px-4 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// //           >
// //             <option value="all">All Roles</option>
// //             <option value="admin">Admin</option>
// //             <option value="developer">Developer</option>
// //             <option value="tester">Tester</option>
// //             <option value="scrum_master">Scrum Master</option>
// //             <option value="product_owner">Product Owner</option>
// //             <option value="client">Client</option>
// //           </select>
// //         </div>
// //       </div>

// //       {/* User Form Modal */}
// //       {showForm && (
// //         <div className="fixed inset-0 bg-slate-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
// //           <div className="relative top-20 mx-auto p-5 border w-full max-w-md shadow-lg rounded-md bg-white">
// //             <form onSubmit={handleSubmit} className="space-y-4">
// //               <div className="flex justify-between items-center mb-4">
// //                 <h2 className="text-2xl font-bold text-slate-900">
// //                   {editingUser ? 'Edit User' : 'Add New User'}
// //                 </h2>
// //               </div>

// //               {error && (
// //                 <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
// //                   {error}
// //                 </div>
// //               )}

// //               {/* Name */}
// //               <div>
// //                 <label className="block text-sm font-medium text-slate-700 mb-1">
// //                   Full Name *
// //                 </label>
// //                 <input
// //                   type="text"
// //                   name="name"
// //                   value={formData.name}
// //                   onChange={handleChange}
// //                   className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// //                   placeholder="John Doe"
// //                   required
// //                 />
// //               </div>

// //               {/* Email */}
// //               <div>
// //                 <label className="block text-sm font-medium text-slate-700 mb-1">
// //                   Email *
// //                 </label>
// //                 <input
// //                   type="email"
// //                   name="email"
// //                   value={formData.email}
// //                   onChange={handleChange}
// //                   className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// //                   placeholder="john@example.com"
// //                   required
// //                 />
// //               </div>

// //               {/* Password */}
// //               <div>
// //                 <label className="block text-sm font-medium text-slate-700 mb-1">
// //                   Password {editingUser && '(leave blank to keep current)'}
// //                 </label>
// //                 <div className="relative">
// //                   <input
// //                     type={showPassword ? 'text' : 'password'}
// //                     name="password"
// //                     value={formData.password}
// //                     onChange={handleChange}
// //                     className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// //                     placeholder={editingUser ? 'Leave blank to keep current' : 'Enter password'}
// //                   />
// //                   <button
// //                     type="button"
// //                     onClick={() => setShowPassword(!showPassword)}
// //                     className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
// //                   >
// //                     {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
// //                   </button>
// //                 </div>
// //               </div>

// //               {/* Role */}
// //               <div>
// //                 <label className="block text-sm font-medium text-slate-700 mb-1">
// //                   Role *
// //                 </label>
// //                 <select
// //                   name="role"
// //                   value={formData.role}
// //                   onChange={handleChange}
// //                   className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// //                   required
// //                 >
// //                   <option value="developer">Developer</option>
// //                   <option value="tester">Tester</option>
// //                   <option value="admin">Admin</option>
// //                   <option value="scrum_master">Scrum Master</option>
// //                   <option value="product_owner">Product Owner</option>
// //                   <option value="client">Client</option>
// //                 </select>

// //                 {/* Role Descriptions */}
// //                 <p className="mt-1 text-xs text-slate-500">
// //                   {formData.role === 'admin' && '👑 Full system access'}
// //                   {formData.role === 'developer' && '💻 Can work on tasks'}
// //                   {formData.role === 'tester' && '🧪 Can test and report bugs'}
// //                   {formData.role === 'scrum_master' && '📊 Manages sprints, tasks, and workflow'}
// //                   {formData.role === 'product_owner' && '📌 Manages product backlog & prioritization'}
// //                   {formData.role === 'client' && '🤝 Read-only access to view project progress'}
// //                 </p>
// //               </div>

// //               {/* Team Name (Optional - Simple Text Input) */}
// //               <div>
// //                 <label className="block text-sm font-medium text-slate-700 mb-1">
// //                   Team Name (Optional)
// //                 </label>
// //                 <input
// //                   type="text"
// //                   name="team_name"
// //                   value={formData.team_name}
// //                   onChange={handleChange}
// //                   className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
// //                   placeholder="e.g., Backend Team, Frontend Team"
// //                 />
// //                 <p className="mt-1 text-xs text-slate-500">
// //                   Enter a team name to group users together
// //                 </p>
// //               </div>

// //               {/* Actions */}
// //               <div className="flex justify-end space-x-3 pt-4 border-t">
// //                 <button
// //                   type="button"
// //                   onClick={() => {
// //                     setShowForm(false);
// //                     setEditingUser(null);
// //                     setFormData({ name: '', email: '', password: '', role: 'developer', team_name: '' });
// //                     setError('');
// //                   }}
// //                   className="px-4 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50"
// //                   disabled={formLoading}
// //                 >
// //                   Cancel
// //                 </button>
// //                 <button
// //                   type="submit"
// //                   className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50"
// //                   disabled={formLoading}
// //                 >
// //                   {formLoading ? 'Saving...' : editingUser ? 'Update User' : 'Create User'}
// //                 </button>
// //               </div>
// //             </form>
// //           </div>
// //         </div>
// //       )}

// //       {/* Users List */}
// //       {filteredUsers.length === 0 ? (
// //         <div className="text-center py-12 bg-white rounded-lg shadow">
// //           <User className="mx-auto h-12 w-12 text-slate-400" />
// //           <h3 className="mt-2 text-sm font-medium text-slate-900">No users found</h3>
// //           <p className="mt-1 text-sm text-slate-500">
// //             {searchTerm || filterRole !== 'all'
// //               ? 'Try adjusting your search or filter'
// //               : 'Get started by creating a new user'
// //             }
// //           </p>
// //         </div>
// //       ) : (
// //         <div className="space-y-8">
// //           {/* Users with Teams - Grouped */}
// //           {hasTeams && Object.entries(groups).map(([teamName, teamUsers]) => (
// //             <div key={teamName}>
// //               <div className="mb-4 flex items-center">
// //                 <UsersIcon className="h-5 w-5 text-brand-600 mr-2" />
// //                 <h2 className="text-xl font-semibold text-slate-900">
// //                   {teamName}
// //                 </h2>
// //                 <span className="ml-2 px-2.5 py-0.5 text-xs font-medium bg-brand-100 text-brand-800 rounded-full">
// //                   {teamUsers.length} {teamUsers.length === 1 ? 'member' : 'members'}
// //                 </span>
// //               </div>
              
// //               <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
// //                 {teamUsers.map((u) => (
// //                   <div
// //                     key={u.id}
// //                     className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow border-l-4 border-brand-500"
// //                   >
// //                     <div className="p-6">
// //                       {/* User Icon and Role Badge */}
// //                       <div className="flex items-start justify-between mb-4">
// //                         <div className="flex items-center space-x-3">
// //                           <div className="flex-shrink-0">
// //                             <div className="h-12 w-12 rounded-full bg-brand-100 flex items-center justify-center text-2xl">
// //                               {getRoleIcon(u.role)}
// //                             </div>
// //                           </div>
// //                           <div>
// //                             <h3 className="text-lg font-semibold text-slate-900">{u.name}</h3>
// //                             <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getRoleBadgeColor(u.role)}`}>
// //                               {u.role.replace('_', ' ').toUpperCase()}
// //                             </span>
// //                           </div>
// //                         </div>
// //                       </div>

// //                       {/* Email */}
// //                       <div className="mb-4">
// //                         <div className="flex items-center text-sm text-slate-500">
// //                           <Mail className="h-4 w-4 mr-2" />
// //                           <span className="truncate">{u.email}</span>
// //                         </div>
// //                       </div>

// //                       {/* Actions */}
// //                       <div className="flex space-x-2 pt-4 border-t border-slate-200">
// //                         <button
// //                           onClick={() => handleEdit(u)}
// //                           className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 bg-white hover:bg-slate-50"
// //                         >
// //                           <Edit className="h-4 w-4 mr-1" />
// //                           Edit
// //                         </button>
// //                         {u.id !== user.id && (
// //                           <button
// //                             onClick={() => handleDelete(u.id)}
// //                             className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-red-300 rounded-md text-sm font-medium text-red-700 bg-white hover:bg-red-50"
// //                           >
// //                             <Trash2 className="h-4 w-4 mr-1" />
// //                             Delete
// //                           </button>
// //                         )}
// //                       </div>
// //                     </div>
// //                   </div>
// //                 ))}
// //               </div>
// //             </div>
// //           ))}

// //           {/* Users without Teams - Regular Display */}
// //           {usersWithoutTeams.length > 0 && (
// //             <div>
// //               {hasTeams && (
// //                 <div className="mb-4">
// //                   <h2 className="text-xl font-semibold text-slate-900">
// //                     Other Users
// //                   </h2>
// //                   <p className="text-sm text-slate-500">Users not assigned to any team</p>
// //                 </div>
// //               )}
              
// //               <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
// //                 {usersWithoutTeams.map((u) => (
// //                   <div
// //                     key={u.id}
// //                     className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow"
// //                   >
// //                     <div className="p-6">
// //                       {/* User Icon and Role Badge */}
// //                       <div className="flex items-start justify-between mb-4">
// //                         <div className="flex items-center space-x-3">
// //                           <div className="flex-shrink-0">
// //                             <div className="h-12 w-12 rounded-full bg-brand-100 flex items-center justify-center text-2xl">
// //                               {getRoleIcon(u.role)}
// //                             </div>
// //                           </div>
// //                           <div>
// //                             <h3 className="text-lg font-semibold text-slate-900">{u.name}</h3>
// //                             <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getRoleBadgeColor(u.role)}`}>
// //                               {u.role.replace('_', ' ').toUpperCase()}
// //                             </span>
// //                           </div>
// //                         </div>
// //                       </div>

// //                       {/* Email */}
// //                       <div className="mb-4">
// //                         <div className="flex items-center text-sm text-slate-500">
// //                           <Mail className="h-4 w-4 mr-2" />
// //                           <span className="truncate">{u.email}</span>
// //                         </div>
// //                       </div>

// //                       {/* Actions */}
// //                       <div className="flex space-x-2 pt-4 border-t border-slate-200">
// //                         <button
// //                           onClick={() => handleEdit(u)}
// //                           className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 bg-white hover:bg-slate-50"
// //                         >
// //                           <Edit className="h-4 w-4 mr-1" />
// //                           Edit
// //                         </button>
// //                         {u.id !== user.id && (
// //                           <button
// //                             onClick={() => handleDelete(u.id)}
// //                             className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-red-300 rounded-md text-sm font-medium text-red-700 bg-white hover:bg-red-50"
// //                           >
// //                             <Trash2 className="h-4 w-4 mr-1" />
// //                             Delete
// //                           </button>
// //                         )}
// //                       </div>
// //                     </div>
// //                   </div>
// //                 ))}
// //               </div>
// //             </div>
// //           )}
// //         </div>
// //       )}

// //       {/* Stats Summary */}
// //       <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
// //         <div className="bg-purple-50 overflow-hidden shadow rounded-lg">
// //           <div className="p-5">
// //             <div className="flex items-center">
// //               <div className="flex-shrink-0">
// //                 <Shield className="h-6 w-6 text-purple-600" />
// //               </div>
// //               <div className="ml-5 w-0 flex-1">
// //                 <dl>
// //                   <dt className="text-sm font-medium text-slate-500 truncate">
// //                     Admins
// //                   </dt>
// //                   <dd className="text-2xl font-semibold text-slate-900">
// //                     {users.filter(u => u.role === 'admin').length}
// //                   </dd>
// //                 </dl>
// //               </div>
// //             </div>
// //           </div>
// //         </div>

// //         <div className="bg-blue-50 overflow-hidden shadow rounded-lg">
// //           <div className="p-5">
// //             <div className="flex items-center">
// //               <div className="flex-shrink-0">
// //                 <User className="h-6 w-6 text-blue-600" />
// //               </div>
// //               <div className="ml-5 w-0 flex-1">
// //                 <dl>
// //                   <dt className="text-sm font-medium text-slate-500 truncate">
// //                     Developers
// //                   </dt>
// //                   <dd className="text-2xl font-semibold text-slate-900">
// //                     {users.filter(u => u.role === 'developer').length}
// //                   </dd>
// //                 </dl>
// //               </div>
// //             </div>
// //           </div>
// //         </div>

// //         <div className="bg-green-50 overflow-hidden shadow rounded-lg">
// //           <div className="p-5">
// //             <div className="flex items-center">
// //               <div className="flex-shrink-0">
// //                 <User className="h-6 w-6 text-green-600" />
// //               </div>
// //               <div className="ml-5 w-0 flex-1">
// //                 <dl>
// //                   <dt className="text-sm font-medium text-slate-500 truncate">
// //                     Testers
// //                   </dt>
// //                   <dd className="text-2xl font-semibold text-slate-900">
// //                     {users.filter(u => u.role === 'tester').length}
// //                   </dd>
// //                 </dl>
// //               </div>
// //             </div>
// //           </div>
// //         </div>
// //       </div>
// //     </div>
// //   );
// // };

// // export default Users;



// import React, { useState, useEffect } from 'react';
// import { useAuth } from '../../contexts/AuthContext';
// import { authAPI } from '../../services/api';
// import { 
//   Plus, Edit, Trash2, User, Mail, Shield, 
//   Eye, EyeOff, Search, Filter, Users as UsersIcon,
//   Crown, Briefcase
// } from 'lucide-react';

// const Users = () => {
//   const { user } = useAuth();
//   const [users, setUsers] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [showForm, setShowForm] = useState(false);
//   const [editingUser, setEditingUser] = useState(null);
//   const [searchTerm, setSearchTerm] = useState('');
//   const [filterRole, setFilterRole] = useState('all');
//   const [formData, setFormData] = useState({
//     name: '',
//     email: '',
//     password: '',
//     role: 'developer',
//     team_name: ''
//   });
//   const [showPassword, setShowPassword] = useState(false);
//   const [error, setError] = useState('');
//   const [formLoading, setFormLoading] = useState(false);

//   useEffect(() => {
//     fetchUsers();
//   }, []);

//   const fetchUsers = async () => {
//     try {
//       setLoading(true);
//       const response = await authAPI.getUsers();
//       setUsers(response.data);
//     } catch (error) {
//       console.error('Error fetching users:', error);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleCreateEdit = () => {
//     fetchUsers();
//     setShowForm(false);
//     setEditingUser(null);
//     setFormData({ name: '', email: '', password: '', role: 'developer', team_name: '' });
//     setError('');
//   };

//   const handleEdit = (user) => {
//     setEditingUser(user);
//     setFormData({
//       name: user.name,
//       email: user.email,
//       password: '',
//       role: user.role,
//       team_name: user.team_name || ''
//     });
//     setShowForm(true);
//   };

//   const handleDelete = async (userId) => {
//     if (!window.confirm('Are you sure you want to delete this user?')) return;
    
//     try {
//       await authAPI.delete(userId);
//       fetchUsers();
//     } catch (error) {
//       console.error('Error deleting user:', error);
//       alert('Failed to delete user');
//     }
//   };

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     setError('');

//     // Validation
//     if (!formData.name.trim()) {
//       setError('Name is required');
//       return;
//     }
//     if (!formData.email.trim()) {
//       setError('Email is required');
//       return;
//     }
//     if (!editingUser && !formData.password) {
//       setError('Password is required for new users');
//       return;
//     }

//     setFormLoading(true);
//     try {
//       if (editingUser) {
//         // Update user
//         const updateData = {
//           name: formData.name,
//           email: formData.email,
//           role: formData.role,
//           team_name: formData.team_name.trim() || null
//         };
//         if (formData.password) {
//           updateData.password = formData.password;
//         }
//         await authAPI.update(editingUser.id, updateData);
//       } else {
//         // Create new user
//         const createData = {
//           ...formData,
//           team_name: formData.team_name.trim() || null
//         };
//         await authAPI.register(createData);
//       }
//       handleCreateEdit();
//     } catch (error) {
//       console.error('Error saving user:', error);
//       setError(error.response?.data?.detail || 'Failed to save user');
//     } finally {
//       setFormLoading(false);
//     }
//   };

//   const handleChange = (e) => {
//     const { name, value } = e.target;
//     setFormData(prev => ({
//       ...prev,
//       [name]: value
//     }));
//   };

//   const getRoleBadgeColor = (role) => {
//     switch(role) {
//       case 'COMPANY_ADMIN': return 'bg-purple-100 text-purple-800 border-purple-200';
//       case 'scrum_master': return 'bg-orange-100 text-orange-800 border-orange-200';
//       case 'product_owner': return 'bg-pink-100 text-pink-800 border-pink-200';
//       case 'developer': return 'bg-blue-100 text-blue-800 border-blue-200';
//       case 'tester': return 'bg-green-100 text-green-800 border-green-200';
//       case 'client': return 'bg-cyan-100 text-cyan-800 border-cyan-200';
//       default: return 'bg-slate-100 text-slate-800 border-slate-200';
//     }
//   };

//   const getRoleIcon = (role) => {
//     switch(role) {
//       case 'COMPANY_ADMIN': return '👑';
//       case 'scrum_master': return '📊';
//       case 'product_owner': return '📌';
//       case 'developer': return '💻';
//       case 'tester': return '🧪';
//       case 'client': return '🤝';
//       default: return '👤';
//     }
//   };

//   // Filter users
//   const filteredUsers = users.filter(u => {
//     const matchesSearch = u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
//                           u.email.toLowerCase().includes(searchTerm.toLowerCase());
//     const matchesRole = filterRole === 'all' || u.role === filterRole;
//     return matchesSearch && matchesRole;
//   });

//   // Organize users hierarchically
//   const organizeUsers = () => {
//     const management = []; // Admin, Scrum Master, Product Owner
//     const teamGroups = {}; // Users with team_name
//     const others = []; // Others without team

//     filteredUsers.forEach(u => {
//       // Management roles (top level)
//       if (['COMPANY_ADMIN', 'client', 'scrum_master', 'product_owner', 'PROJECT_MANAGER'].includes(u.role)) {
//         management.push(u);
//       }
//       // Users with teams (middle level)
//       else if (u.team_name && u.team_name.trim()) {
//         if (!teamGroups[u.team_name]) {
//           teamGroups[u.team_name] = [];
//         }
//         teamGroups[u.team_name].push(u);
//       }
//       // Others (bottom level)
//       else {
//         others.push(u);
//       }
//     });

//     return { management, teamGroups, others };
//   };

//   const isAdmin = user?.role === 'COMPANY_ADMIN' || user?.role === 'scrum_master' || user?.role === 'PROJECT_MANAGER';

//   if (!isAdmin) {
//     return (
//       <div className="text-center py-12">
//         <Shield className="mx-auto h-12 w-12 text-slate-400" />
//         <h3 className="mt-2 text-sm font-medium text-slate-900">Access Denied</h3>
//         <p className="mt-1 text-sm text-slate-500">
//           You don't have permission to view this page.
//         </p>
//       </div>
//     );
//   }

//   if (loading) {
//     return (
//       <div className="flex justify-center items-center h-64">
//         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-600"></div>
//       </div>
//     );
//   }

//   const { management, teamGroups, others } = organizeUsers();

//   const renderUserCard = (u, borderColor = 'border-slate-200') => (
//     <div
//       key={u.id}
//       className={`bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow border-l-4 ${borderColor}`}
//     >
//       <div className="p-6">
//         {/* User Icon and Role Badge */}
//         <div className="flex items-start justify-between mb-4">
//           <div className="flex items-center space-x-3">
//             <div className="flex-shrink-0">
//               <div className="h-12 w-12 rounded-full bg-brand-100 flex items-center justify-center text-2xl">
//                 {getRoleIcon(u.role)}
//               </div>
//             </div>
//             <div>
//               <h3 className="text-lg font-semibold text-slate-900">{u.name}</h3>
//               <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getRoleBadgeColor(u.role)}`}>
//                 {u.role.replace('_', ' ').toUpperCase()}
//               </span>
//             </div>
//           </div>
//         </div>

//         {/* Email */}
//         <div className="mb-4">
//           <div className="flex items-center text-sm text-slate-500">
//             <Mail className="h-4 w-4 mr-2" />
//             <span className="truncate">{u.email}</span>
//           </div>
//         </div>

//         {/* Actions */}
//         <div className="flex space-x-2 pt-4 border-t border-slate-200">
//           <button
//             onClick={() => handleEdit(u)}
//             className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 bg-white hover:bg-slate-50"
//           >
//             <Edit className="h-4 w-4 mr-1" />
//             Edit
//           </button>
//           {u.id !== user.id && (
//             <button
//               onClick={() => handleDelete(u.id)}
//               className="flex-1 inline-flex justify-center items-center px-3 py-2 border border-red-300 rounded-md text-sm font-medium text-red-700 bg-white hover:bg-red-50"
//             >
//               <Trash2 className="h-4 w-4 mr-1" />
//               Delete
//             </button>
//           )}
//         </div>
//       </div>
//     </div>
//   );

//   return (
//     <div>
//       {/* Header */}
//       <div className="mb-6">
//         <div className="flex justify-between items-center">
//           <div>
//             <h1 className="text-2xl font-bold text-slate-900">Users Management</h1>
//             <p className="mt-1 text-sm text-slate-500">
//               Manage user accounts and permissions ({filteredUsers.length} users)
//             </p>
//           </div>
//           <button
//             onClick={() => setShowForm(true)}
//             className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700"
//           >
//             <Plus className="h-4 w-4 mr-2" />
//             Add User
//           </button>
//         </div>

//         {/* Search and Filter */}
//         <div className="mt-4 flex flex-col sm:flex-row gap-3">
//           <div className="relative flex-1">
//             <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
//             <input
//               type="text"
//               placeholder="Search users by name or email..."
//               value={searchTerm}
//               onChange={(e) => setSearchTerm(e.target.value)}
//               className="pl-10 w-full px-4 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
//             />
//           </div>
//           <select
//             value={filterRole}
//             onChange={(e) => setFilterRole(e.target.value)}
//             className="px-4 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
//           >
//             <option value="all">All Roles</option>
//             <option value="admin">Admin</option>
//             <option value="scrum_master">Scrum Master</option>
//             <option value="product_owner">Product Owner</option>
//             <option value="developer">Developer</option>
//             <option value="tester">Tester</option>
//             <option value="client">Client</option>
//           </select>
//         </div>
//       </div>

//       {/* User Form Modal */}
//       {showForm && (
//         <div className="fixed inset-0 bg-slate-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
//           <div className="relative top-20 mx-auto p-5 border w-full max-w-md shadow-lg rounded-md bg-white">
//             <form onSubmit={handleSubmit} className="space-y-4">
//               <div className="flex justify-between items-center mb-4">
//                 <h2 className="text-2xl font-bold text-slate-900">
//                   {editingUser ? 'Edit User' : 'Add New User'}
//                 </h2>
//               </div>

//               {error && (
//                 <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
//                   {error}
//                 </div>
//               )}

//               {/* Name */}
//               <div>
//                 <label className="block text-sm font-medium text-slate-700 mb-1">
//                   Full Name *
//                 </label>
//                 <input
//                   type="text"
//                   name="name"
//                   value={formData.name}
//                   onChange={handleChange}
//                   className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
//                   placeholder="John Doe"
//                   required
//                 />
//               </div>

//               {/* Email */}
//               <div>
//                 <label className="block text-sm font-medium text-slate-700 mb-1">
//                   Email *
//                 </label>
//                 <input
//                   type="email"
//                   name="email"
//                   value={formData.email}
//                   onChange={handleChange}
//                   className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
//                   placeholder="john@example.com"
//                   required
//                 />
//               </div>

//               {/* Password */}
//               <div>
//                 <label className="block text-sm font-medium text-slate-700 mb-1">
//                   Password {editingUser && '(leave blank to keep current)'}
//                 </label>
//                 <div className="relative">
//                   <input
//                     type={showPassword ? 'text' : 'password'}
//                     name="password"
//                     value={formData.password}
//                     onChange={handleChange}
//                     className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
//                     placeholder={editingUser ? 'Leave blank to keep current' : 'Enter password'}
//                   />
//                   <button
//                     type="button"
//                     onClick={() => setShowPassword(!showPassword)}
//                     className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
//                   >
//                     {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
//                   </button>
//                 </div>
//               </div>

//               {/* Role */}
//               <div>
//                 <label className="block text-sm font-medium text-slate-700 mb-1">
//                   Role *
//                 </label>
//                 <select
//                   name="role"
//                   value={formData.role}
//                   onChange={handleChange}
//                   className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
//                   required
//                 >
//                   <option value="developer">Developer</option>
//                   <option value="tester">Tester</option>
//                   <option value="admin">Admin</option>
//                   <option value="scrum_master">Scrum Master</option>
//                   <option value="product_owner">Product Owner</option>
//                   <option value="client">Client</option>
//                 </select>

//                 {/* Role Descriptions */}
//                 <p className="mt-1 text-xs text-slate-500">
//                   {formData.role === 'admin' && '👑 Full system access'}
//                   {formData.role === 'developer' && '💻 Can work on tasks'}
//                   {formData.role === 'tester' && '🧪 Can test and report bugs'}
//                   {formData.role === 'scrum_master' && '📊 Manages sprints, tasks, and workflow'}
//                   {formData.role === 'product_owner' && '📌 Manages product backlog & prioritization'}
//                   {formData.role === 'client' && '🤝 Read-only access to view project progress'}
//                 </p>
//               </div>

//               {/* Team Name (Optional - Only show for non-management roles) */}
//               {!['COMPANY_ADMIN','client', 'scrum_master', 'product_owner', 'PROJECT_MANAGER'].includes(formData.role) && (
//                 <div>
//                   <label className="block text-sm font-medium text-slate-700 mb-1">
//                     Team Name (Optional)
//                   </label>
//                   <input
//                     type="text"
//                     name="team_name"
//                     value={formData.team_name}
//                     onChange={handleChange}
//                     className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500"
//                     placeholder="e.g., Backend Team, Frontend Team"
//                   />
//                   <p className="mt-1 text-xs text-slate-500">
//                     Enter a team name to group users together
//                   </p>
//                 </div>
//               )}

//               {/* Actions */}
//               <div className="flex justify-end space-x-3 pt-4 border-t">
//                 <button
//                   type="button"
//                   onClick={() => {
//                     setShowForm(false);
//                     setEditingUser(null);
//                     setFormData({ name: '', email: '', password: '', role: 'developer', team_name: '' });
//                     setError('');
//                   }}
//                   className="px-4 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50"
//                   disabled={formLoading}
//                 >
//                   Cancel
//                 </button>
//                 <button
//                   type="submit"
//                   className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50"
//                   disabled={formLoading}
//                 >
//                   {formLoading ? 'Saving...' : editingUser ? 'Update User' : 'Create User'}
//                 </button>
//               </div>
//             </form>
//           </div>
//         </div>
//       )}

//       {/* Users List */}
//       {filteredUsers.length === 0 ? (
//         <div className="text-center py-12 bg-white rounded-lg shadow">
//           <User className="mx-auto h-12 w-12 text-slate-400" />
//           <h3 className="mt-2 text-sm font-medium text-slate-900">No users found</h3>
//           <p className="mt-1 text-sm text-slate-500">
//             {searchTerm || filterRole !== 'all'
//               ? 'Try adjusting your search or filter'
//               : 'Get started by creating a new user'
//             }
//           </p>
//         </div>
//       ) : (
//         <div className="space-y-8">
//           {/* LEVEL 1: Management (Admin, Scrum Master, Product Owner) */}
//           {management.length > 0 && (
//             <div>
//               <div className="mb-4 flex items-center">
//                 <Crown className="h-6 w-6 text-purple-600 mr-2" />
//                 <h2 className="text-2xl font-bold text-slate-900">
//                   Management
//                 </h2>
//                 <span className="ml-3 px-3 py-1 text-sm font-medium bg-purple-100 text-purple-800 rounded-full">
//                   {management.length} {management.length === 1 ? 'member' : 'members'}
//                 </span>
//               </div>
//               <p className="text-sm text-slate-600 mb-4">
//                 Admins, Scrum Masters, and Product Owners with full project oversight
//               </p>
              
//               <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
//                 {management.map((u) => renderUserCard(u, 'border-purple-500'))}
//               </div>
//             </div>
//           )}

//           {/* LEVEL 2: Team Members (Grouped by Team) */}
//           {Object.keys(teamGroups).length > 0 && (
//             <div>
//               <div className="mb-6 flex items-center">
//                 <UsersIcon className="h-6 w-6 text-brand-600 mr-2" />
//                 <h2 className="text-2xl font-bold text-slate-900">
//                   Team Members
//                 </h2>
//                 <span className="ml-3 px-3 py-1 text-sm font-medium bg-brand-100 text-brand-800 rounded-full">
//                   {Object.values(teamGroups).flat().length} members in {Object.keys(teamGroups).length} {Object.keys(teamGroups).length === 1 ? 'team' : 'teams'}
//                 </span>
//               </div>

//               <div className="space-y-6">
//                 {Object.entries(teamGroups).map(([teamName, teamUsers]) => (
//                   <div key={teamName} className="bg-slate-50 rounded-lg p-4">
//                     <div className="mb-4 flex items-center">
//                       <Briefcase className="h-5 w-5 text-brand-600 mr-2" />
//                       <h3 className="text-lg font-semibold text-slate-900">
//                         {teamName}
//                       </h3>
//                       <span className="ml-2 px-2.5 py-0.5 text-xs font-medium bg-brand-100 text-brand-800 rounded-full">
//                         {teamUsers.length} {teamUsers.length === 1 ? 'member' : 'members'}
//                       </span>
//                     </div>
                    
//                     <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
//                       {teamUsers.map((u) => renderUserCard(u, 'border-brand-500'))}
//                     </div>
//                   </div>
//                 ))}
//               </div>
//             </div>
//           )}

//           {/* LEVEL 3: Other Users (No Team) */}
//           {others.length > 0 && (
//             <div>
//               <div className="mb-4 flex items-center">
//                 <User className="h-6 w-6 text-slate-600 mr-2" />
//                 <h2 className="text-2xl font-bold text-slate-900">
//                   Other Users
//                 </h2>
//                 <span className="ml-3 px-3 py-1 text-sm font-medium bg-slate-100 text-slate-800 rounded-full">
//                   {others.length} {others.length === 1 ? 'user' : 'users'}
//                 </span>
//               </div>
//               <p className="text-sm text-slate-600 mb-4">
//                 Users not assigned to any team
//               </p>
              
//               <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
//                 {others.map((u) => renderUserCard(u, 'border-slate-300'))}
//               </div>
//             </div>
//           )}
//         </div>
//       )}

//       {/* Stats Summary */}
//       <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
//         <div className="bg-purple-50 overflow-hidden shadow rounded-lg">
//           <div className="p-5">
//             <div className="flex items-center">
//               <div className="flex-shrink-0">
//                 <Crown className="h-6 w-6 text-purple-600" />
//               </div>
//               <div className="ml-5 w-0 flex-1">
//                 <dl>
//                   <dt className="text-sm font-medium text-slate-500 truncate">
//                     Management
//                   </dt>
//                   <dd className="text-2xl font-semibold text-slate-900">
//                     {users.filter(u => ['COMPANY_ADMIN', 'client', 'scrum_master', 'product_owner', 'PROJECT_MANAGER'].includes(u.role)).length}
//                   </dd>
//                 </dl>
//               </div>
//             </div>
//           </div>
//         </div>

//         <div className="bg-blue-50 overflow-hidden shadow rounded-lg">
//           <div className="p-5">
//             <div className="flex items-center">
//               <div className="flex-shrink-0">
//                 <User className="h-6 w-6 text-blue-600" />
//               </div>
//               <div className="ml-5 w-0 flex-1">
//                 <dl>
//                   <dt className="text-sm font-medium text-slate-500 truncate">
//                     Developers
//                   </dt>
//                   <dd className="text-2xl font-semibold text-slate-900">
//                     {users.filter(u => u.role === 'developer').length}
//                   </dd>
//                 </dl>
//               </div>
//             </div>
//           </div>
//         </div>

//         <div className="bg-green-50 overflow-hidden shadow rounded-lg">
//           <div className="p-5">
//             <div className="flex items-center">
//               <div className="flex-shrink-0">
//                 <User className="h-6 w-6 text-green-600" />
//               </div>
//               <div className="ml-5 w-0 flex-1">
//                 <dl>
//                   <dt className="text-sm font-medium text-slate-500 truncate">
//                     Testers
//                   </dt>
//                   <dd className="text-2xl font-semibold text-slate-900">
//                     {users.filter(u => u.role === 'tester').length}
//                   </dd>
//                 </dl>
//               </div>
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default Users;


import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { authAPI, teamsAPI } from '../../services/api';
import { formatRoleLabel } from '../../utils/roleDisplay';
import TeamCreateModal from '../../components/TeamCreateModal';
import { 
  Plus, Edit, Trash2, User, Mail, Shield, 
  Eye, EyeOff, Search, Filter, Users as UsersIcon,
  Crown, Briefcase, UserPlus, X, Loader2
} from 'lucide-react';

import NewCredentialsModal from '../../components/common/NewCredentialsModal';
import usePlan from '../../components/billing/usePlan';

const Users = () => {
  const { has } = usePlan();
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'developer',
    team_name: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [teams, setTeams] = useState([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [showAddTeam, setShowAddTeam] = useState(false);
  const [newCredentials, setNewCredentials] = useState(null);

  const fetchTeams = async () => {
    try {
      setTeamsLoading(true);
      const res = await teamsAPI.getAll();
      setTeams(res.data || []);
    } catch (err) {
      console.error('Error fetching teams:', err);
      setTeams([]);
    } finally {
      setTeamsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    if (showForm) fetchTeams();
  }, [showForm]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await authAPI.getUsers();
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEdit = () => {
    fetchUsers();
    setShowForm(false);
    setEditingUser(null);
    setFormData({ name: '', email: '', password: '', role: 'developer', team_name: '' });
    setError('');
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      team_name: user.team_name || ''
    });
    setShowForm(true);
  };

  const handleDelete = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    
    try {
      await authAPI.delete(userId);
      fetchUsers();
    } catch (error) {
      console.error('Error deleting user:', error);
      alert('Failed to delete user');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!formData.name.trim()) {
      setError('Name is required');
      return;
    }
    if (!formData.email.trim()) {
      setError('Email is required');
      return;
    }

    setFormLoading(true);
    try {
      if (editingUser) {
        // Update user
        const updateData = {
          name: formData.name,
          email: formData.email,
          role: formData.role,
          team_name: formData.team_name.trim() || null
        };
        if (formData.password) {
          updateData.password = formData.password;
        }
        await authAPI.update(editingUser.id, updateData);
      } else {
        // Create new user - password will be auto-generated on backend
        const createData = {
          name: formData.name,
          email: formData.email,
          role: formData.role,
          team_name: formData.team_name.trim() || null
        };
        const { data: created } = await authAPI.createTenantUser(createData);
        if (created.temporary_password) setNewCredentials(created);
      }
      handleCreateEdit();
    } catch (error) {
      console.error('Error saving user:', error);
      const detail = error.response?.data?.detail;
      setError(
        typeof detail === 'string' ? detail : detail?.errors?.join('. ') || 'Failed to save user'
      );
    } finally {
      setFormLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleTeamCreatedFromModal = async (created) => {
    await fetchTeams();
    await fetchUsers();
    setFormData((prev) => ({ ...prev, team_name: created.name }));
    setShowAddTeam(false);
  };

  const teamOptions = React.useMemo(() => {
    const names = teams.map((t) => t.name);
    const current = formData.team_name?.trim();
    if (current && !names.includes(current)) {
      return [...names, current];
    }
    return names;
  }, [teams, formData.team_name]);

  const getRoleBadgeColor = (role) => {
    switch(role) {
      case 'COMPANY_ADMIN': return 'bg-purple-50 text-purple-700 border-purple-100';
      case 'scrum_master': return 'bg-orange-50 text-orange-700 border-orange-100';
      case 'PROJECT_MANAGER': return 'bg-teal-50 text-teal-700 border-teal-100';
      case 'product_owner': return 'bg-pink-50 text-pink-700 border-pink-100';
      case 'developer': return 'bg-blue-50 text-blue-700 border-blue-100';
      case 'tester': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
      case 'client': return 'bg-cyan-50 text-cyan-700 border-cyan-100';
      default: return 'bg-slate-50 text-slate-700 border-slate-100';
    }
  };

  const getRoleIcon = (role) => {
    switch(role) {
      case 'COMPANY_ADMIN': return '👑';
      case 'scrum_master': return '📊';
      case 'PROJECT_MANAGER': return '📋';
      case 'product_owner': return '📌';
      case 'developer': return '💻';
      case 'tester': return '🧪';
      case 'client': return '🤝';
      default: return '👤';
    }
  };

  // Filter users
  const filteredUsers = users.filter(u => {
    const matchesSearch = u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          u.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = filterRole === 'all' || u.role === filterRole;
    return matchesSearch && matchesRole;
  });

  // Organize users hierarchically
  const MANAGEMENT_ROLES = [
    'COMPANY_ADMIN',
    'client',
    'scrum_master',
    'product_owner',
    'PROJECT_MANAGER',
  ];

  const organizeUsers = () => {
    const management = [];
    const teamGroups = {};
    const others = [];

    filteredUsers.forEach((u) => {
      const isManagement = MANAGEMENT_ROLES.includes(u.role);
      const hasTeam = u.team_name && u.team_name.trim();

      if (isManagement) {
        management.push(u);
      }

      if (hasTeam) {
        const teamName = u.team_name.trim();
        if (!teamGroups[teamName]) {
          teamGroups[teamName] = [];
        }
        teamGroups[teamName].push(u);
      } else if (!isManagement) {
        others.push(u);
      }
    });

    const teamSortOrder = {
      COMPANY_ADMIN: 0,
      PROJECT_MANAGER: 1,
      scrum_master: 2,
      product_owner: 3,
      developer: 4,
      tester: 5,
      client: 6,
    };
    Object.keys(teamGroups).forEach((name) => {
      teamGroups[name].sort(
        (a, b) => (teamSortOrder[a.role] ?? 99) - (teamSortOrder[b.role] ?? 99)
      );
    });

    return { management, teamGroups, others };
  };

  const canManage =
    user?.role === 'COMPANY_ADMIN' ||
    user?.role === 'scrum_master' ||
    user?.role === 'PROJECT_MANAGER' ||
    user?.role === 'product_owner';
  const canDeleteUser =
    user?.role === 'COMPANY_ADMIN' ||
    !!user?.is_super_admin ||
    user?.role === 'SUPER_ADMIN';

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 gap-3">
        <div className="h-8 w-8 border-3 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Loading users…</p>
      </div>
    );
  }

  const { management, teamGroups, others } = organizeUsers();

  const inputCls = "w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600";
  const labelCls = "block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5";

  const renderUserCard = (u, accentColor = '#94a3b8') => (
    <div
      key={u.id}
      className="bg-white border border-slate-200 rounded-xl hover:border-slate-300 hover:shadow-sm transition-all overflow-hidden flex flex-col border-l-[3px]"
      style={{ borderLeftColor: accentColor }}
    >
      <div className="p-3">
        <div className="flex items-start gap-2.5 mb-2">
          <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center text-base shrink-0">
            {getRoleIcon(u.role)}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-slate-900 truncate">{u.name}</h3>
            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold border mt-0.5 ${getRoleBadgeColor(u.role)}`}>
              {formatRoleLabel(u.role, {
                isSuperAdmin:
                  !!u.is_super_admin || u.role === "SUPER_ADMIN",
              })}
            </span>
          </div>
        </div>

        <div className="space-y-1 mb-2">
          <div className="flex items-center text-xs text-slate-500">
            <Mail className="h-3 w-3 mr-1.5 shrink-0" />
            <span className="truncate">{u.email}</span>
          </div>
          {u.team_name && u.team_name.trim() && (
            <div className="flex items-center text-xs text-slate-600">
              <Briefcase className="h-3 w-3 mr-1.5 shrink-0 text-slate-400" />
              <span className="truncate font-medium">{u.team_name}</span>
            </div>
          )}
        </div>

        {canManage && (
          <div className="flex gap-1.5 pt-2 border-t border-slate-100">
            <button
              onClick={() => handleEdit(u)}
              className="flex-1 inline-flex justify-center items-center px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 bg-white hover:bg-slate-50 transition-colors"
            >
              <Edit className="h-3 w-3 mr-1" />
              Edit
            </button>
            {u.id !== user.id && canDeleteUser && (
              <button
                onClick={() => handleDelete(u.id)}
                className="flex-1 inline-flex justify-center items-center px-2 py-1.5 border border-red-100 rounded-lg text-xs font-medium text-red-600 bg-white hover:bg-red-50 transition-colors"
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col min-h-full bg-white">
      <NewCredentialsModal account={newCredentials} onClose={() => setNewCredentials(null)} />
      {/* Top bar */}
      <div className="bg-white pb-4 flex items-center justify-between gap-4 sticky -top-5 z-10">
        <div className="flex items-center gap-3 shrink-0">
          <h1 className="text-2xl font-bold text-slate-900">Users</h1>
          <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full font-medium">
            {filteredUsers.length}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-xl">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search users…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-brand-600 focus:bg-white transition-colors"
            />
          </div>
          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 focus:outline-none focus:border-brand-600 focus:bg-white transition-colors text-slate-700"
          >
            <option value="all">All Roles</option>
            <option value="COMPANY_ADMIN">{formatRoleLabel("COMPANY_ADMIN")}</option>
            <option value="scrum_master">Scrum Master</option>
            <option value="PROJECT_MANAGER">Project Manager</option>
            <option value="product_owner">Product Owner</option>
            <option value="developer">Developer</option>
            <option value="tester">Tester</option>
            <option value="client">Client</option>
          </select>
        </div>

        {canManage && (
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-lg transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" /> Add User
          </button>
        )}
      </div>

      <div className="py-4 flex-1">
      {/* Stats Summary */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-purple-50 flex items-center justify-center shrink-0">
            <Crown className="h-4 w-4 text-purple-500" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Management</p>
            <p className="text-lg font-bold text-slate-900">
              {users.filter(u => ['COMPANY_ADMIN', 'client', 'scrum_master', 'product_owner', 'PROJECT_MANAGER'].includes(u.role)).length}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
            <User className="h-4 w-4 text-blue-500" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Developers</p>
            <p className="text-lg font-bold text-slate-900">
              {users.filter(u => u.role === 'developer').length}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
            <User className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Testers</p>
            <p className="text-lg font-bold text-slate-900">
              {users.filter(u => u.role === 'tester').length}
            </p>
          </div>
        </div>
      </div>

      {/* User Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-brand-600 flex items-center justify-center">
                  <User className="w-3.5 h-3.5 text-white" />
                </div>
                <h2 className="font-bold text-slate-900 text-base">
                  {editingUser ? 'Edit User' : 'New User'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!formLoading) {
                    setShowForm(false);
                    setEditingUser(null);
                    setFormData({ name: '', email: '', password: '', role: 'developer', team_name: '' });
                    setError('');
                  }
                }}
                disabled={formLoading}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="overflow-y-auto px-5 py-4 space-y-3 flex-1">
                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-medium">
                    {error}
                  </div>
                )}

                {!editingUser && (
                  <div className="p-3 bg-blue-50 border border-blue-100 text-blue-700 rounded-xl text-xs">
                    <strong>Note:</strong> Password is auto-generated from the email and sent to the user.
                  </div>
                )}

                <div>
                  <label className={labelCls}>Full Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className={inputCls}
                    placeholder="John Doe"
                    required
                  />
                </div>

                <div>
                  <label className={labelCls}>Email *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className={inputCls}
                    placeholder="john@example.com"
                    required
                  />
                </div>

                {editingUser && (
                  <div>
                    <label className={labelCls}>Password (optional)</label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className={inputCls}
                        placeholder="Leave blank to keep current"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className={labelCls}>Role *</label>
                  <select
                    name="role"
                    value={formData.role}
                    onChange={handleChange}
                    className={inputCls}
                    required
                  >
                    <option value="developer">Developer</option>
                    <option value="tester">Tester</option>
                    <option value="COMPANY_ADMIN">{formatRoleLabel("COMPANY_ADMIN")}</option>
                    <option value="scrum_master">Scrum Master</option>
                    <option value="PROJECT_MANAGER">Project Manager</option>
                    <option value="product_owner">Product Owner</option>
                    <option value="client" disabled={!has('clients')}>{has('clients') ? 'Client' : 'Client (needs Basic plan)'}</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {formData.role === 'COMPANY_ADMIN' && `${formatRoleLabel("COMPANY_ADMIN")} — full organization access`}
                    {formData.role === 'developer' && 'Can work on tasks'}
                    {formData.role === 'tester' && 'Can test and report bugs'}
                    {formData.role === 'scrum_master' && 'Manages sprints, tasks, and workflow'}
                    {formData.role === 'PROJECT_MANAGER' && 'Coordinates delivery and team workload'}
                    {formData.role === 'product_owner' && 'Manages product backlog & prioritization'}
                    {formData.role === 'client' && 'Read-only access to view progress'}
                  </p>
                </div>

                <div>
                  <label className={labelCls}>Team (Optional)</label>
                  <div className="flex gap-2">
                    <select
                      name="team_name"
                      value={formData.team_name}
                      onChange={handleChange}
                      disabled={teamsLoading}
                      className={`${inputCls} flex-1 min-w-0`}
                    >
                      <option value="">No team</option>
                      {teamOptions.map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowAddTeam(true)}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 transition-colors"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add team
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100 bg-slate-50 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingUser(null);
                    setFormData({ name: '', email: '', password: '', role: 'developer', team_name: '' });
                    setError('');
                  }}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
                  disabled={formLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl disabled:opacity-50 transition-colors inline-flex items-center gap-2"
                  disabled={formLoading}
                >
                  {formLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {formLoading ? 'Saving…' : editingUser ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <TeamCreateModal
        open={showAddTeam}
        onClose={() => setShowAddTeam(false)}
        onCreated={handleTeamCreatedFromModal}
      />

      {/* Users List */}
      {filteredUsers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="h-12 w-12 rounded-xl bg-brand-600/10 flex items-center justify-center mb-3">
            <User className="w-6 h-6 text-brand-600" />
          </div>
          <h3 className="text-sm font-semibold text-slate-800 mb-1">No users found</h3>
          <p className="text-xs text-slate-500 max-w-xs">
            {searchTerm || filterRole !== 'all'
              ? 'Try adjusting your search or filter'
              : 'Get started by creating a new user'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {management.length > 0 && (
            <div>
              <div className="mb-3 flex items-center gap-2">
                <Crown className="h-4 w-4 text-purple-500" />
                <h2 className="text-sm font-bold text-slate-800">Management</h2>
                <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  {management.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {management.map((u) => renderUserCard(u, '#a855f7'))}
              </div>
            </div>
          )}

          {Object.keys(teamGroups).length > 0 && (
            <div>
              <div className="mb-3 flex items-center gap-2">
                <UsersIcon className="h-4 w-4 text-slate-500" />
                <h2 className="text-sm font-bold text-slate-800">Team Members</h2>
                <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  {Object.values(teamGroups).flat().length} in {Object.keys(teamGroups).length} {Object.keys(teamGroups).length === 1 ? 'team' : 'teams'}
                </span>
              </div>

              <div className="space-y-4">
                {Object.entries(teamGroups).map(([teamName, teamUsers]) => (
                  <div key={teamName} className="bg-white border border-slate-200 rounded-xl p-3">
                    <div className="mb-3 flex items-center gap-2">
                      <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                      <h3 className="text-xs font-bold text-slate-700  tracking-wider">{teamName}</h3>
                      <span className="text-[11px] font-semibold text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded">
                        {teamUsers.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {teamUsers.map((u) => renderUserCard(u, '#6366f1'))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {others.length > 0 && (
            <div>
              <div className="mb-3 flex items-center gap-2">
                <User className="h-4 w-4 text-slate-400" />
                <h2 className="text-sm font-bold text-slate-800">Other Users</h2>
                <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  {others.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {others.map((u) => renderUserCard(u, '#94a3b8'))}
              </div>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};

export default Users;