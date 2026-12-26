import React from 'react';
import { useNavigate } from 'react-router-dom';
import TaskForm from './TaskForm';

const TaskCreate = () => {
  const navigate = useNavigate();

  const handleSuccess = () => {
    navigate('/tasks');
  };

  const handleCancel = () => {
    navigate('/tasks');
  };

  return (
    <TaskForm 
      onSuccess={handleSuccess}
      onCancel={handleCancel}
    />
  );
};

export default TaskCreate;