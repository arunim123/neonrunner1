
// We rely on globals loaded via script tags in index.html to avoid ESM resolution issues
declare const tf: any;
declare const poseDetection: any;

let detector: any = null;

export const initDetector = async () => {
  if (detector) return detector;
  
  // Wait for TFJS to be ready
  await tf.ready();
  
  // Use MultiPose (Lightning) - Optimized config
  const model = poseDetection.SupportedModels.MoveNet;
  const detectorConfig = {
    modelType: poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING, 
    enableSmoothing: true, // Internal smoothing
    minPoseScore: 0.25, // Slightly higher threshold to reduce noise
  };
  detector = await poseDetection.createDetector(model, detectorConfig);
  return detector;
};

// Optimized pose estimation logic
export const estimatePose = async (video: HTMLVideoElement, targetX?: number | null) => {
  if (!detector) return null;
  
  try {
    const poses = await detector.estimatePoses(video, {
      maxPoses: 3, // Scan up to 3 people
      flipHorizontal: false
    });

    if (poses.length === 0) return null;

    // --- CALIBRATION MODE (No Target) ---
    // Goal: Find the intended player (usually the closest/largest person in frame)
    if (targetX === undefined || targetX === null) {
      let bestMetric = -1;
      let bestPose = null;

      for (const pose of poses) {
        // Calculate rough "size" of the person using shoulder width
        // This helps distinguish the main user from people in the background
        let sizeScore = 0;
        const leftSh = pose.keypoints.find((k: any) => k.name === 'left_shoulder');
        const rightSh = pose.keypoints.find((k: any) => k.name === 'right_shoulder');
        
        if (leftSh && rightSh && leftSh.score > 0.3 && rightSh.score > 0.3) {
           // Normalized width relative to video width
           sizeScore = Math.abs(leftSh.x - rightSh.x) / video.videoWidth; 
        }

        // Metric combines confidence score and size. 
        // We weight size heavily to pick the foreground person.
        const metric = pose.score + (sizeScore * 2); 

        if (metric > bestMetric) {
            bestMetric = metric;
            bestPose = pose;
        }
      }
      return bestPose;
    }

    // --- GAME MODE (Locked Target) ---
    // Goal: Strictly track the person closest to the calibrated X position
    
    let closestPose = null;
    let minDistance = 0.2; // Strict threshold: Must be within 20% of screen width to be considered

    for (const pose of poses) {
      // Determine Pose X Center (Nose preferred, then Hips, then Shoulders)
      // We use the same priority logic as Calibration to ensure consistency
      const nose = pose.keypoints.find((k: any) => k.name === 'nose');
      let poseX = -1;

      if (nose && nose.score > 0.3) {
        poseX = nose.x / video.videoWidth;
      } else {
        const leftHip = pose.keypoints.find((k: any) => k.name === 'left_hip');
        const rightHip = pose.keypoints.find((k: any) => k.name === 'right_hip');
        if (leftHip && rightHip && leftHip.score > 0.3) {
            poseX = ((leftHip.x + rightHip.x) / 2) / video.videoWidth;
        } else {
             // Try shoulders if hips fail
            const leftSh = pose.keypoints.find((k: any) => k.name === 'left_shoulder');
            const rightSh = pose.keypoints.find((k: any) => k.name === 'right_shoulder');
            if (leftSh && rightSh && leftSh.score > 0.3) {
                poseX = ((leftSh.x + rightSh.x) / 2) / video.videoWidth;
            }
        }
      }

      if (poseX === -1) continue; // Invalid pose

      const dist = Math.abs(poseX - targetX);
      
      if (dist < minDistance) {
        minDistance = dist;
        closestPose = pose;
      }
    }

    return closestPose;

  } catch (e) {
    console.error("Pose estimation error:", e);
    return null;
  }
};
