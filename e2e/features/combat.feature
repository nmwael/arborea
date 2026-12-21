Feature: Combat and party status
  As a player
  I want to attack enemies, take realtime damage back, and see it on my portraits
  So that combat has consequences I can read at a glance

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded
    And I am at the Saltwatch start facing east
    And the wretch is in front of me

  Scenario: The party strip shows all five slots with the first active
    Then the party strip shows five slots
    And slot 1 is active and shows "Wayfarer" at full health
    And slots 2 through 5 are empty

  Scenario: Attacking the wretch deals damage and can defeat it
    Given I move closer to the wretch
    When I press "Enter"
    Then the wretch takes damage
    When I keep attacking until the wretch falls
    Then the wretch is removed from the scene

  Scenario: The wretch deals realtime damage back to the party
    Given the wretch is alive and in reach
    When I wait for the wretch to strike
    Then the active portrait flashes red
    And the party strip shows reduced health for "Wayfarer"

  Scenario: A fallen party member shows as fallen, not dead by colour alone
    When "Wayfarer" is reduced to 0 health
    Then slot 1 shows "Fallen"
    And the portrait carries the fallen mark

  Scenario: Using a pack item restores health
    Given I walk to the Saltglass shard and interact
    And "Wayfarer" has taken damage
    When I open the pack and use "Saltglass"
    Then "Wayfarer" health is restored
    And my pack does not contain "Saltglass"
