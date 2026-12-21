Feature: Monster movement and range combat
  As a player
  I want monsters to close the distance and me to attack at range
  So that combat feels dynamic and positioning matters

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded
    And I am at the Saltwatch start facing east
    And the wretch is in front of me

  Scenario: The wretch moves toward me over time
    When I wait for the wretch to move
    Then the wretch is closer to me than before

  Scenario: The wretch deals damage once it reaches melee range
    When I wait for the wretch to reach melee range and strike
    Then the active portrait flashes red

  Scenario: Melee attack works only when the enemy is in melee reach
    Given the wretch is far from me
    When I press "Enter"
    Then nothing is in reach to attack

  Scenario: Ranged attack hits an enemy at distance
    Given the wretch is far from me
    When I press "R"
    Then the wretch takes ranged damage
