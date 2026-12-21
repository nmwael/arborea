Feature: Grid step movement
  As a player
  I want one press to move one tile or turn one compass point
  So that movement is stable and grid-based

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded
    And I am at the Saltwatch start facing east

  Scenario: Pressing W moves one tile forward
    When I press "w"
    Then my position has moved east

  Scenario: Pressing S moves one tile backward
    When I press "s"
    Then my position has moved west

  Scenario: Pressing left arrow turns left one compass point
    When I press "arrowleft"
    Then my facing has turned left

  Scenario: Pressing right arrow turns right one compass point
    When I press "arrowright"
    Then my facing has turned right

  Scenario: Holding a key moves only one tile, not continuously
    When I hold "w" for 400 milliseconds
    Then my position has moved east
    And my position is at 2.5 by 1.5
