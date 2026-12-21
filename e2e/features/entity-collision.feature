Feature: Entity collision
  As a player
  I cannot walk through monsters
  So that enemies are physical obstacles

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded
    And I am at the Saltwatch start facing east
    And the wretch is in front of me

  Scenario: Walking into a monster stops movement
    When I hold "w" for 2000 milliseconds
    Then my position is blocked before the wretch
