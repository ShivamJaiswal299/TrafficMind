"""
Traffic Signal Control Policy Module.

Note: This is a rule-based longest-wait policy with a running estimate,
not full Q-learning. It uses only the Python standard library so students
can read, trace, and modify the decision logic directly.
"""

import random


# =============================================================================
# STATE
# =============================================================================

def reset_state(start_ns=4, start_ew=2):
    """
    Initialize the intersection waiting queues at the start of an episode.

    Args:
        start_ns (int): Starting number of waiting cars on the North-South road.
        start_ew (int): Starting number of waiting cars on the East-West road.

    Returns:
        tuple[int, int]: Non-negative (ns_wait, ew_wait) queue lengths.
    """
    ns_wait = max(0, int(start_ns))
    ew_wait = max(0, int(start_ew))
    return (ns_wait, ew_wait)


# =============================================================================
# POLICY
# =============================================================================

def choose_action(ns_wait, ew_wait, current_phase):
    """
    Select the next green phase using the longest-wait rule.

    Give the road with the larger waiting queue the green light.
    If both roads are tied, keep the current_phase to avoid unnecessary switches.

    Args:
        ns_wait (int): Current waiting cars on the North-South road.
        ew_wait (int): Current waiting cars on the East-West road.
        current_phase (str): Currently active green phase ("NS" or "EW").

    Returns:
        str: Chosen green phase, either "NS" or "EW".
    """
    if ns_wait > ew_wait:
        return "NS"
    if ew_wait > ns_wait:
        return "EW"
    return current_phase


def update_estimate(estimates, action, reduction_achieved, alpha=0.2):
    """
    Update the running estimate of cars cleared per green step for a road.

    Applies an exponential moving average update:
        estimate += alpha * (reduction_achieved - estimate)

    Args:
        estimates (dict): Mapping of {"NS": float, "EW": float}.
        action (str): The phase that received green ("NS" or "EW").
        reduction_achieved (float): Actual number of cars cleared this step.
        alpha (float): Learning rate / step-size parameter (default 0.2).

    Returns:
        float: The updated estimate for the chosen road.
    """
    current_est = float(estimates.get(action, 0.0))
    updated_est = current_est + alpha * (float(reduction_achieved) - current_est)
    estimates[action] = updated_est
    return updated_est


# =============================================================================
# SIMULATION
# =============================================================================

def step(ns_wait, ew_wait, action, reduction=2, increase=1):
    """
    Advance the intersection by one signal cycle.

    The green road clears up to `reduction` cars (never dropping below 0).
    The red road accumulates `increase` new waiting cars.
    Reward is the negative sum of remaining waiting cars: -(next_ns + next_ew).

    Args:
        ns_wait (int): Current waiting cars on the North-South road.
        ew_wait (int): Current waiting cars on the East-West road.
        action (str): Chosen green phase ("NS" or "EW").
        reduction (int): Cars cleared from the green road (default 2).
        increase (int): Cars added to the red road (default 1).

    Returns:
        tuple[int, int, int]: (next_ns, next_ew, reward)
    """
    ns_wait = max(0, int(ns_wait))
    ew_wait = max(0, int(ew_wait))
    reduction = max(0, int(reduction))
    increase = max(0, int(increase))

    if action == "NS":
        next_ns = max(0, ns_wait - reduction)
        next_ew = ew_wait + increase
    else:
        next_ns = ns_wait + increase
        next_ew = max(0, ew_wait - reduction)

    reward = -(next_ns + next_ew)
    return (next_ns, next_ew, reward)


def simulate_random_episode(start_ns=4, start_ew=2, steps=30, reduction=2, increase=1):
    """
    Run one baseline episode choosing "NS" or "EW" uniformly at random.

    Used to plot a random-policy baseline alongside the longest-wait policy
    on the episode reward chart.

    Args:
        start_ns (int): Starting North-South queue.
        start_ew (int): Starting East-West queue.
        steps (int): Number of steps in the episode.
        reduction (int): Cars cleared on green.
        increase (int): Cars added on red.

    Returns:
        int: Total cumulative reward for the random-policy episode.
    """
    ns_wait, ew_wait = reset_state(start_ns, start_ew)
    total_reward = 0

    for _ in range(int(steps)):
        action = random.choice(["NS", "EW"])
        ns_wait, ew_wait, reward = step(ns_wait, ew_wait, action, reduction, increase)
        total_reward += reward

    return total_reward