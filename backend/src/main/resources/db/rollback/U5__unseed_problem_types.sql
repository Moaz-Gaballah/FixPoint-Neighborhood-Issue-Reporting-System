DELETE FROM problem_types WHERE slug IN (
    'pothole', 'streetlight', 'garbage', 'illegal_dumping', 'water_leak',
    'sewage_overflow', 'damaged_sidewalk', 'broken_traffic_light', 'damaged_road_sign',
    'fallen_tree', 'blocked_drain', 'road_flooding', 'graffiti', 'damaged_public_bench',
    'stray_animals', 'noise_complaint', 'abandoned_vehicle', 'exposed_electrical_wires',
    'open_manhole', 'burning_waste', 'other'
);
