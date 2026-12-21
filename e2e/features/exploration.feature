Feature: Exploring the Saltwatch signal room
  As a player
  I want to move through the first-person dungeon view
  So that the world responds to my keyboard without letting me walk through walls

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded

  Scenario: The player starts at the Saltwatch entrance facing east
    Given I am at the Saltwatch start facing east
    Then I am still standing on a floor tile

  Scenario: Walking forward moves the player east
    Given I am at the Saltwatch start facing east
    When I hold "w" for 600 milliseconds
    Then my position has moved east
    And I am still standing on a floor tile

  Scenario: Resizing keeps the canvas full-screen without scrollbars
    Given I open the Arborea game at 1280 by 720
    When I resize the window to 960 by 540
    Then the canvas fills the window without scrollbars

  Scenario: Arrow keys walk forward and backward
    Given I am at the Saltwatch start facing east
    When I hold "ArrowUp" for 600 milliseconds
    Then my position has moved east
    And I am still standing on a floor tile

  Scenario: Arrow down walks backward from the start
    Given I am at the Saltwatch start facing east
    When I hold "ArrowDown" for 300 milliseconds
    Then my position has moved west

  Scenario: Arrow left turns the player left
    Given I am at the Saltwatch start facing east
    When I hold "ArrowLeft" for 300 milliseconds
    Then my facing has turned left

  Scenario: Arrow right turns the player right
    Given I am at the Saltwatch start facing east
    When I hold "ArrowRight" for 600 milliseconds
    Then my facing has turned right
