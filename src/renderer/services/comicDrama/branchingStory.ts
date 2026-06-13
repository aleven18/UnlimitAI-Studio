/**
 * @file Branching Story — interactive story engine with decision nodes,
 * multiple endings, path tracking, and decision-tree visualization data.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('BranchingStory')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface Choice {
  id: string
  label: string
  /** Target panelId to jump to when this choice is selected */
  targetPanelId: string
  /** Optional condition key that must be met for this choice to appear */
  conditionKey?: string
  /** Optional flag set when this choice is selected */
  setFlag?: string
}

export interface DecisionNode {
  panelId: string
  choices: Choice[]
  /** Whether this is a terminal node (ending) */
  isEnding?: boolean
  endingType?: Ending['type']
  endingTitle?: string
}

export type EndingType = 'good' | 'normal' | 'bad' | 'hidden' | 'secret'

export interface Ending {
  panelId: string
  title: string
  type: EndingType
  /** Number of choices needed to reach this ending from root */
  depth: number
}

export interface StoryTree {
  projectId: string
  rootPanelId: string
  nodes: Map<string, DecisionNode>
}

export interface StoryPath {
  choices: string[]
  visitedPanels: string[]
  ending: Ending | null
  totalChoices: number
}

export interface TreeNodeData {
  id: string
  label: string
  isEnding: boolean
  endingType?: EndingType
  children: TreeNodeData[]
}

// ---------------------------------------------------------------------------
// Internal: in-memory story tree store
// ---------------------------------------------------------------------------

const treeStore = new Map<string, StoryTree>()

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Create a decision node for a panel.
 */
export function createDecisionNode(panelId: string, choices: Choice[]): DecisionNode {
  if (choices.length < 2 || choices.length > 4) {
    logger.warn('Decision node should have 2-4 choices', { panelId, choiceCount: choices.length })
  }

  const node: DecisionNode = {
    panelId,
    choices,
    isEnding: false
  }

  logger.debug('Decision node created', { panelId, choiceCount: choices.length })
  return node
}

/**
 * Build a complete story tree from a collection of decision nodes.
 */
export function buildStoryTree(projectId: string, rootPanelId: string, nodes: DecisionNode[]): StoryTree {
  const nodeMap = new Map<string, DecisionNode>()
  for (const node of nodes) {
    nodeMap.set(node.panelId, node)
  }

  const tree: StoryTree = {
    projectId,
    rootPanelId,
    nodes: nodeMap
  }

  treeStore.set(projectId, tree)

  logger.info('Story tree built', {
    projectId,
    nodeCount: nodeMap.size,
    rootPanelId
  })

  return tree
}

/**
 * Resolve a path through the story tree given a sequence of choice IDs.
 */
export function resolvePath(tree: StoryTree, choiceIds: string[]): StoryPath {
  try {
    const visitedPanels: string[] = []
    let currentPanelId = tree.rootPanelId
    let ending: Ending | null = null

    for (const choiceId of choiceIds) {
      const node = tree.nodes.get(currentPanelId)
      if (!node) {
        logger.warn('Node not found during path resolution', { panelId: currentPanelId })
        break
      }

      visitedPanels.push(currentPanelId)

      const choice = node.choices.find((c) => c.id === choiceId)
      if (!choice) {
        logger.warn('Choice not found in node', { panelId: currentPanelId, choiceId })
        break
      }

      currentPanelId = choice.targetPanelId
    }

    // Check if we ended at a terminal node
    const finalNode = tree.nodes.get(currentPanelId)
    if (finalNode?.isEnding) {
      ending = {
        panelId: currentPanelId,
        title: finalNode.endingTitle ?? 'Unknown Ending',
        type: finalNode.endingType ?? 'normal',
        depth: choiceIds.length
      }
      visitedPanels.push(currentPanelId)
    }

    logger.info('Path resolved', {
      projectId: tree.projectId,
      choicesMade: choiceIds.length,
      panelsVisited: visitedPanels.length,
      hasEnding: !!ending
    })

    return {
      choices: choiceIds,
      visitedPanels,
      ending,
      totalChoices: choiceIds.length
    }
  } catch (error) {
    logger.error('resolvePath failed', error)
    return { choices: choiceIds, visitedPanels: [], ending: null, totalChoices: choiceIds.length }
  }
}

/**
 * Find all possible endings in the story tree.
 */
export function getAllEndings(tree: StoryTree): Ending[] {
  try {
    const endings: Ending[] = []

    // BFS to find all terminal nodes and their depths
    const queue: { panelId: string; depth: number }[] = [{ panelId: tree.rootPanelId, depth: 0 }]
    const visited = new Set<string>()

    while (queue.length > 0) {
      const { panelId, depth } = queue.shift()!

      if (visited.has(panelId)) continue
      visited.add(panelId)

      const node = tree.nodes.get(panelId)
      if (!node) continue

      if (node.isEnding) {
        endings.push({
          panelId,
          title: node.endingTitle ?? `Ending ${endings.length + 1}`,
          type: node.endingType ?? 'normal',
          depth
        })
      }

      for (const choice of node.choices) {
        queue.push({ panelId: choice.targetPanelId, depth: depth + 1 })
      }
    }

    logger.info('All endings found', {
      projectId: tree.projectId,
      endingCount: endings.length,
      types: endings.map((e) => e.type)
    })

    return endings
  } catch (error) {
    logger.error('getAllEndings failed', error)
    return []
  }
}

/**
 * Calculate reachability — how many distinct paths lead to each panel.
 * Returns a Map of panelId → path count.
 */
export function calculateReachability(tree: StoryTree): Map<string, number> {
  const reachability = new Map<string, number>()

  // Initialize all nodes
  for (const panelId of tree.nodes.keys()) {
    reachability.set(panelId, 0)
  }

  // DFS path counting with memoization
  const pathCounts = new Map<string, number>()

  function countPaths(panelId: string): number {
    if (pathCounts.has(panelId)) return pathCounts.get(panelId)!

    const node = tree.nodes.get(panelId)
    if (!node || node.isEnding) {
      pathCounts.set(panelId, 1)
      return 1
    }

    let total = 0
    for (const choice of node.choices) {
      total += countPaths(choice.targetPanelId)
    }

    pathCounts.set(panelId, total)
    return total
  }

  countPaths(tree.rootPanelId)

  // Now calculate how many paths LEAD TO each node (reverse perspective)
  const incomingPaths = new Map<string, number>()
  for (const panelId of tree.nodes.keys()) {
    incomingPaths.set(panelId, 0)
  }
  incomingPaths.set(tree.rootPanelId, 1)

  // BFS from root, accumulating incoming path counts
  const visited = new Set<string>()
  const queue = [tree.rootPanelId]

  while (queue.length > 0) {
    const currentId = queue.shift()!
    if (visited.has(currentId)) continue
    visited.add(currentId)

    const node = tree.nodes.get(currentId)
    if (!node) continue

    for (const choice of node.choices) {
      const current = incomingPaths.get(choice.targetPanelId) ?? 0
      incomingPaths.set(choice.targetPanelId, current + (incomingPaths.get(currentId) ?? 1))
      queue.push(choice.targetPanelId)
    }
  }

  for (const [panelId, count] of incomingPaths) {
    reachability.set(panelId, count)
  }

  try {
    logger.info('Reachability calculated', {
      projectId: tree.projectId,
      totalNodes: reachability.size
    })

    return reachability
  } catch (error) {
    logger.error('calculateReachability failed', error)
    return new Map<string, number>()
  }
}

/**
 * Export tree as hierarchical JSON for UI visualization.
 */
export function exportTreeVisualization(tree: StoryTree): TreeNodeData {
  try {
    function buildNode(panelId: string, visited: Set<string>): TreeNodeData {
      const node = tree.nodes.get(panelId)
      const alreadyVisited = visited.has(panelId)
      visited.add(panelId)

      const children: TreeNodeData[] = []
      if (node && !alreadyVisited) {
        for (const choice of node.choices) {
          children.push(buildNode(choice.targetPanelId, new Set(visited)))
        }
      }

      return {
        id: panelId,
        label: node?.endingTitle ?? panelId,
        isEnding: node?.isEnding ?? false,
        endingType: node?.endingType,
        children
      }
    }

    return buildNode(tree.rootPanelId, new Set())
  } catch (error) {
    logger.error('exportTreeVisualization failed', error)
    return { id: tree.rootPanelId, label: tree.rootPanelId, isEnding: false, children: [] }
  }
}
