# schemas/__init__.py
"""
Pydantic schemas for request/response validation
"""

from .schemas import (
    # Enums
    UserRole,
    TaskStatus,
    TaskType,
    BacklogStatus,
    EpicStatus,
    
    # User Schemas
    UserBase,
    UserCreate,
    UserCreated,
    ProfileUpdate,
    PasswordReset,
    UserUpdate,
    UserLogin,
    UserResponse,
    UserWithToken,
    UserDeleteResponse,

    # Tenant / Super Admin
    TenantResponse,
    TenantUpdate,
    TenantClientCreate,
    TenantClientCreated,

    # Project Schemas
    ProjectBase,
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse,

    # Team Schemas
    TeamBase,
    TeamCreate,
    TeamUpdate,
    TeamResponse,
    
    # Task Schemas
    TaskBase,
    TaskCreate,
    TaskUpdate,
    TaskResponse,
    MyTaskResponse,
    SprintTasksResponse,
    
    # Sprint Schemas
    SprintBase,
    SprintCreate,
    SprintUpdate,
    SprintResponse,
    
    # Backlog Schemas
    ProductBacklogBase,
    ProductBacklogCreate,
    ProductBacklogUpdate,
    ProductBacklogResponse,
    BacklogRejection,
    
    # Epic Schemas
    EpicBase,
    EpicCreate,
    EpicUpdate,
    EpicResponse,
    
    # Feature Schemas
    FeatureBase,
    FeatureCreate,
    FeatureUpdate,
    FeatureResponse,
    
    # User Story Schemas
    UserStoryBase,
    UserStoryCreate,
    UserStoryUpdate,
    UserStoryResponse,
    
    # Bug Schemas
    BugCreate,
    BugUpdate,
    BugRetestUpdate,
    BugResponse,
    BugStatusUpdate,
    
    # SubTask Schemas
    SubTaskBase,
    SubTaskCreate,
    SubTaskUpdate,
    SubTaskResponse,
    
    # Comment Schemas
    CommentCreate,
    CommentOut,
    CommentResponse,
    
    # Activity Log Schemas
    ActivityLogCreate,
    ActivityLogResponse,
    
    # Feedback Schemas
    FeedbackBase,
    FeedbackCreate,
    FeedbackResponse,
    
    # Notification Schemas
    NotificationBase,
    NotificationCreate,
    NotificationUpdate,
    NotificationResponse,
    NotificationStats,
    
    # Report Schemas
    TaskReport,
    ProjectReport,
)

__all__ = [
    # Enums
    "UserRole",
    "TaskStatus",
    "TaskType",
    "BacklogStatus",
    "EpicStatus",
    
    # User
    "UserBase",
    "UserCreate",
    "UserCreated",
    "ProfileUpdate",
    "PasswordReset",
    "UserUpdate",
    "UserLogin",
    "UserResponse",
    "UserWithToken",
    "UserDeleteResponse",

    "TenantResponse",
    "TenantUpdate",
    "TenantClientCreate",
    "TenantClientCreated",

    # Project
    "ProjectBase",
    "ProjectCreate",
    "ProjectUpdate",
    "ProjectResponse",

    "TeamBase",
    "TeamCreate",
    "TeamUpdate",
    "TeamResponse",
    
    # Task
    "TaskBase",
    "TaskCreate",
    "TaskUpdate",
    "TaskResponse",
    "MyTaskResponse",
    "SprintTasksResponse",
    
    # Sprint
    "SprintBase",
    "SprintCreate",
    "SprintUpdate",
    "SprintResponse",
    
    # Backlog
    "ProductBacklogBase",
    "ProductBacklogCreate",
    "ProductBacklogUpdate",
    "ProductBacklogResponse",
    "BacklogRejection",
    
    # Epic
    "EpicBase",
    "EpicCreate",
    "EpicUpdate",
    "EpicResponse",
    
    # Feature
    "FeatureBase",
    "FeatureCreate",
    "FeatureUpdate",
    "FeatureResponse",
    
    # User Story
    "UserStoryBase",
    "UserStoryCreate",
    "UserStoryUpdate",
    "UserStoryResponse",
    
    # Bug
    "BugCreate",
    "BugUpdate",
    "BugRetestUpdate",
    "BugResponse",
    "BugStatusUpdate",
    
    # SubTask
    "SubTaskBase",
    "SubTaskCreate",
    "SubTaskUpdate",
    "SubTaskResponse",
    
    # Comment
    "CommentCreate",
    "CommentOut",
    "CommentResponse",
    
    # Activity Log
    "ActivityLogCreate",
    "ActivityLogResponse",
    
    # Feedback
    "FeedbackBase",
    "FeedbackCreate",
    "FeedbackResponse",
    
    # Notification
    "NotificationBase",
    "NotificationCreate",
    "NotificationUpdate",
    "NotificationResponse",
    "NotificationStats",
    
    # Report
    "TaskReport",
    "ProjectReport",
]