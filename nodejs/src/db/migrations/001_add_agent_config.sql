-- Migration: Add Agent configuration
-- Date: 2025-11-15

-- Add agent configuration to config table
INSERT OR IGNORE INTO config (key, value_json) VALUES
('agent', '{
  "enabled": true,
  "submodels": [],
  "normalize_model": "",
  "final_model": "",
  "thinking_budget": 4096,
  "default_search_enabled": false
}');

-- Update models configuration to include agent as a special model
-- This will be handled in code to preserve existing configuration
