Feature: Sprites in the Saltwatch signal room
  As a player
  I want to see billboard sprites with correct depth and collect reagents
  So that the dungeon feels populated and I can gather Saltglass

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded

  Scenario: The bell-headed wretch stands in the corridor ahead
    Given I am at the Saltwatch start facing east
    Then the visible sprites include "saltwatch.wretch"
    And the canvas shows sprite colours in the viewport

  Scenario: A sprite hidden behind a wall is not drawn
    Given I am at the Saltwatch start facing east
    Then the visible sprites do not include "prop.bell-stump"
    And the scene reports "prop.bell-stump" as present but occluded

  Scenario: Collecting Saltglass puts it in the pack
    Given I am at the Saltwatch start facing east
    When I walk to the Saltglass shard and interact
    Then the Saltglass shard is removed from the scene
    And my pack contains "Saltglass"
    And the HUD message says "Picked up Saltglass."
