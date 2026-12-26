import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import TaskForm from './TaskForm';
import { tasksAPI } from '../../services/api';

const TaskEdit = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTask = async () => {
      try {
        const response = await tasksAPI.getOne(id);
        setTask(response.data);
      } catch (error) {
        console.error('Error fetching task:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchTask();
  }, [id]);

  const handleSuccess = () => {
    navigate('/tasks');
  };

  const handleCancel = () => {
    navigate('/tasks');
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">Loading...</div>;
  }

  return (
    <TaskForm 
      task={task}
      onSuccess={handleSuccess}
      onCancel={handleCancel}
    />
  );
};

export default TaskEdit;